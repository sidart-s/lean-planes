import { artifact } from './artifacts.mjs'
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { warnAt } from './session.mjs'
import { cases } from './cases.mjs'
import { source } from './verify.mjs'
import { sha, request } from './protocol.mjs'

const file=artifact
const rows=readFileSync(file('strategies.jsonl'),'utf8').trim().split('\n').map(JSON.parse)
const lines=['# Session comparison','',
  'Each strategy includes discovery and implementation. Continued retains one live conversation. Handoff supplies only a validated symbol, file and progress. Fresh discards the discovery response. Both separate-session arms start another process.','',
  '| Task | Strategy | Result | Input | Output | Cache writes | Cache reads | Reuse | Extra file reads | Elapsed s | Est. USD |',
  '|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|']
const traces=[]
assert.equal(rows.length,6)
for(const id of ['dashboard','cache']) {
  const c=cases.find(x=>x.id===id)
  for(const variant of ['fresh','handoff','continued']) {
    const row=rows.find(r=>r.id===id && r.variant===variant)
    assert(row)
    assert.equal(row.snapshot,sha(source(c)))
    assert.equal(row.runs.length,variant==='continued'?1:2)
    const symbol=id==='dashboard'?'pushLog':'bucketCost'
    const suffix=variant==='handoff'?'STATE: inspected lib.ts, relevant symbol '+symbol+'. No edits or tests yet.\n':''
    assert.equal(row.runs.at(-1).prompts.at(-1),sha(suffix+request(c)))
    assert.equal(row.runs[0].prompts[0],rows.find(r=>r.id===id).runs[0].prompts[0])
    const sum=f=>row.runs.reduce((v,r)=>v+f(r),0)
    const total=k=>row.runs.every(r=>Number.isFinite(r.usage?.[k]))?sum(r=>r.usage[k]):null
    const [input,output,write,read,short,long]=['input','output','write','read','short','long'].map(total)
    const priced=[input,output,read,short,long].every(Number.isFinite) && short+long===write
    const cost=priced?(2*input+10*output+0.1*read+2.5*short+4*long)/1e6:null
    const reuse=[input,write,read].every(Number.isFinite) && input+write+read>0?
      (100*read/(input+write+read)).toFixed(1)+'%':'unknown'
    lines.push('| '+[id,variant,row.outcome,input,output,write,read,reuse,Math.max(0,sum(r=>r.readCount)-1),
      (sum(r=>r.elapsedMs)/1000).toFixed(1),cost?.toFixed(5)].map(v=>v??'unknown').join(' | ')+' |')
    for (const [i,r] of row.runs.entries()) {
      if (r.usage?.context?.every(Number.isFinite))
        traces.push([id+' '+variant+' '+(i+1),r.usage.context.map(n=>Math.round(n/2000))])
    }
  }
}
lines.push('','Reuse is cache reads divided by all prompt tokens. Extra reads count all Read calls after the first on the one-file fixture. The estimate covers visible usage only and can differ from engine totals. Cost uses per-message Sonnet 5.5 rates across both turns, deduplicating assistant IDs within a process. CLI result totals are retained separately because cumulative turn counters can overlap.',
  '','## Warning simulation','',
  'First warning percent under a 200k token budget. Live rows approximate context with request prompt size. Synthetic stress rows exercise growth at high occupancy. The adaptive trial warns if at least 75% of the threshold is reached and a rise of at least ten percentage points projects crossing the threshold next turn. It never delays the fixed warning.',
  '', '| Trace | Peak % | Fixed 45% | Adaptive |','|---|---:|---:|---:|')
for (const [label,trace] of [...traces,['Synthetic rapid',[10,22,37,55]],['Synthetic gradual',[25,31,36,42,46]],['Synthetic plateau',[10,21,37,37,38]]]) {
  lines.push('| '+[label,Math.max(...trace),warnAt(trace,45,false)??'none',warnAt(trace,45,true)??'none'].join(' | ')+' |')
}
lines.push('','The plateau tests a premature warning. Preserve the fixed policy until paired high-context tasks demonstrate an advantage.')
writeFileSync(file('strategies.md'),lines.join('\n')+'\n')
