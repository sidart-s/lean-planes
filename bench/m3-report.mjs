import { artifact, local } from './artifacts.mjs'
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { cases } from './cases.mjs'
import { needsRepeat, summarize, sha, request } from './protocol.mjs'
import { source } from './verify.mjs'

const file=artifact
const load=name=>readFileSync(file(name),'utf8').trim().split('\n').map(JSON.parse)
const rows=load('runs.jsonl')
const stopped=local ? [] : load('interrupted.jsonl')
const arms=['stock','P1','compact']
const probes=['P2','P3','P4','P4-haiku']
const dollars=n=>Number.isFinite(n)?'$'+n.toFixed(5):'unknown'
const cell=r=>r.outcome+' · '+dollars(r.usd)+' · '+(r.elapsedMs/1000).toFixed(1)+'s'
const sum=(rs,f)=>rs.every(r=>Number.isFinite(f(r)))?rs.reduce((a,r)=>a+f(r),0):null
const pick=(id,arm,trial=1)=>rows.find(r=>r.id===id && r.arm===arm && r.trial===trial)
assert.equal(new Set(rows.map(r=>[r.id,r.arm,r.trial].join('/'))).size,rows.length)
for(const r of [...rows,...stopped]) {
  const c=cases.find(c=>c.id===r.id)
  assert(c && [...arms,...probes].includes(r.arm))
  assert.equal(r.prompt,sha(request(c)))
  assert.equal(r.snapshot,sha(source(c)))
  assert.equal(r.version,'2.1.337 (Claude Code)')
  assert(['pass','fail','error','ungraded'].includes(r.outcome))
  if (r.outcome==='ungraded' && !r.model) continue
  assert.equal(r.model,r.arm==='P4-haiku'?'claude-haiku-5-5':'claude-sonnet-5-5')
  if (r.models.length) assert.deepEqual(r.models,[r.model])
  assert.equal(r.plugins.includes('lean-planes'),r.arm!=='stock')
  const common = list=>list.filter(x=>x!=='lean-planes').sort()
  assert.deepEqual(common(r.plugins), common(pick(r.id,'stock').plugins))
  assert.equal(r.mcp,0)
  assert.deepEqual([...r.tools].sort(),['Edit','Read'])
  if (r.outcome==='pass') assert(r.exit===0 && r.changed && r.patch!==r.snapshot)
}
const lines=['# M3 replay of the M2 suite','',
  'Each cell gives the held-out outcome, estimated API cost and CLI elapsed time. P1 uses the M2 plugin pin. Compact uses the P1 configuration with the stable policy and on-demand grader. See [protocol](../bench/README.md).',
  '', '| Case | Trial | Stock | P1 | Compact |','|---|---:|---|---|---|']
for(const c of cases) {
  const first=arms.map(a=>pick(c.id,a))
  assert(first.every(Boolean),'Missing first trial '+c.id)
  const noisy=needsRepeat(first[0],first[1]) || needsRepeat(first[1],first[2])
  for (const trial of noisy?[1,2]:[1]) {
    const rs=arms.map(a=>pick(c.id,a,trial))
    assert(rs.every(Boolean),'Missing repeat '+c.id)
    lines.push('| '+[c.id,trial,...rs.map(cell)].join(' | ')+' |')
  }
}
lines.push('','## Cost and coverage','',
  '| Trials | Arm | Verified cases | Cost coverage | Total | Per verified case | Input | Output | 5m writes | 1h writes | Cache reads |',
  '|---|---|---|---|---|---|---|---|---|---|---|')
for (const trial of ['First','Paired',...(stopped.length?['Including interruption']:[])]) for(const arm of arms) {
  const pool=trial==='Including interruption'?[...rows,...stopped]:rows
  const rs=pool.filter(r=>r.arm===arm && (trial!=='First' || r.trial===1))
  const m=summarize(rs)
  lines.push('| '+[trial,arm,m.successes+'/10',m.covered+'/'+rs.length,dollars(m.cost),
    m.successes?dollars(m.perPass):'n/a',sum(rs,r=>r.usage?.input),sum(rs,r=>r.usage?.output),
    sum(rs,r=>r.usage?.cache?.ephemeral_5m_input_tokens),sum(rs,r=>r.usage?.cache?.ephemeral_1h_input_tokens),
    sum(rs,r=>r.usage?.read)].map(v=>v??'unknown').join(' | ')+' |')
}
const firstTrials=rows.filter(r=>r.trial===1)
const firstArm = arm=>firstTrials.filter(r=>r.arm===arm)
const reference=summarize(firstArm('P1'))
const candidate=summarize(firstArm('compact'))
const cheaper=cases.filter(c=>pick(c.id,'compact').usd!=null && pick(c.id,'P1').usd!=null &&
  pick(c.id,'compact').usd < pick(c.id,'P1').usd)
const regressions=cases.filter(c=>pick(c.id,'P1').outcome==='pass' && pick(c.id,'compact').outcome!=='pass')
const change=reference.perPass && candidate.perPass!==null ?
  (100*(candidate.perPass/reference.perPass-1)).toFixed(2)+'%' : 'unknown'
lines.push('', 'First-trial compact cost per verified case change relative to P1: '+change+
  '. Lower absolute cost on '+cheaper.length+' of 10 cases. New acceptance losses: '+(regressions.map(c=>c.id).join(', ')||'none')+'.')
const commonPass = cases.filter(c=>arms.every(a=>pick(c.id,a).outcome==='pass'))
const matched = arms.map(a=>a+' '+dollars(summarize(commonPass.map(c=>pick(c.id,a))).perPass))
lines.push('', 'Sensitivity check on '+commonPass.length+' cases that all three arms passed first time, per verified case: '+matched.join(', ')+'. This excludes failures only for diagnosis. The release comparison above retains them.')
lines.push('', 'Paired includes every scheduled repeat and counts each verified case once. Interrupted batch before quota reset: '+
  stopped.length+' ungraded, '+dollars(summarize(stopped).cost)+' reported. These attempts had no complete pair. Zero-token rejections do not measure task cost.',
  '','## First trial startup and tools','',
  '| Arm | Mean initial prompt tokens | Visible skill count | MCP servers | Tool result characters | Reads | Exact repeat reads | Tool errors |',
  '|---|---:|---|---|---|---|---|---|')
for(const arm of arms) {
  const rs=rows.filter(r=>r.arm===arm && r.trial===1)
  const total=sum(rs,r=>r.first?.every(Number.isFinite)?r.first.reduce((a,b)=>a+b,0):null)
  lines.push('| '+[arm,total===null?'unknown':total/rs.length,[...new Set(rs.map(r=>r.skills))].join(', '),0,
    sum(rs,r=>r.toolChars),sum(rs,r=>r.reads),sum(rs,r=>r.repeatReads),sum(rs,r=>r.toolErrors)].join(' | ')+' |')
}
lines.push('','Initial prompt includes the request, tool definitions and all input categories on the first assistant message. Skill count includes built-ins. Serialized tool result characters approximate volume only. No MCP definitions were loaded in this restricted profile.',
  '','## M2 configuration probes','',
  '| Case | P1 | P2 | P3 | P4 | P4 Haiku |','|---|---|---|---|---|---|')
for (const id of ['dashboard','cache']) {
  const rs=['P1',...probes].map(a=>pick(id,a))
  assert(rs.every(Boolean),'Missing probes')
  lines.push('| '+[id,...rs.map(cell)].join(' | ')+' |')
}
writeFileSync(file('results.md'),lines.join('\n')+'\n')
