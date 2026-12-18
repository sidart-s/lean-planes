import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { request, sha, needsRepeat, summarize } from './protocol.mjs'
import { join } from 'node:path'
import { cases } from './cases.mjs'
import { root, source } from './verify.mjs'

const local = process.argv.includes('--local')
const replay = ['m4','m5'].find(m=>process.argv.includes('--'+m))
const dir = join(root,local?'bench':'evidence')
const rows = readFileSync(join(dir,local?'local.jsonl':replay?replay+'-replay.jsonl':'m2-runs.jsonl'),'utf8').trim().split('\n').map(JSON.parse)
const key = r => [r.id,r.arm,r.trial].join('/')
assert.equal(new Set(rows.map(key)).size,rows.length,'Duplicate run')
const find = (id,arm,trial=1) => rows.find(r=>r.id===id && r.arm===arm && r.trial===trial)
for (const r of rows) {
  assert(cases.some(c=>c.id===r.id),'Unknown case')
  assert(['stock','P1','P2','P3','P4','P4-haiku'].includes(r.arm),'Unknown variant')
  assert(['pass','fail','error','ungraded'].includes(r.outcome),'Unknown outcome')
  if(r.outcome==='pass') assert(r.changed && r.snapshot!==r.patch && r.exit===0)
  if(r.models.length) assert.deepEqual(r.models,[r.model],'Unexpected model usage')
}
const baseline = rows.filter(r=>['stock','P1'].includes(r.arm))
const noisy = []
for (const c of cases) {
  const left = find(c.id,'stock'), right = find(c.id,'P1')
  assert(left && right,'Missing baseline pair for '+c.id)
  const hash = sha(source(c))
  for (const r of rows.filter(x=>x.id===c.id)) {
    assert.equal(r.snapshot,hash)
    assert.equal(r.prompt,sha(request(c)))
    assert.equal(r.version,'2.1.337 (Claude Code)')
    if (r.outcome==='ungraded' && !r.model) continue
    assert.equal(r.model,r.arm==='P4-haiku'?'claude-haiku-5-5':'claude-sonnet-5-5')
    assert.deepEqual([...r.tools].sort(),['Edit','Read'])
    assert.equal(r.plugins.includes('lean-planes'),r.arm!=='stock')
    if (left.model) assert.deepEqual(r.plugins.filter(x=>x!=='lean-planes').sort(),[...left.plugins].sort())
  }
  if (needsRepeat(left,right)) noisy.push(c.id)
}
for (const id of noisy) assert(find(id,'stock',2) && find(id,'P1',2),'Repeat required for '+id)
console.log('Repeat pairs:',noisy.join(', ')||'none')
const money = x => x==null?'unknown':'$'+x.toFixed(4)
const secs = r => (r.elapsedMs/1000).toFixed(1)
const cell = r => r ? [r.outcome,money(r.usd),secs(r)+'s'].join(' · ') : 'missing'
const sum = (rs,f) => rs.reduce((s,r)=>s+f(r),0)
const lines = [replay?'# '+replay.toUpperCase()+' control rerun of the M2 paired replay':'# M2 paired replay','',
  'Each cell shows independent outcome, CLI API-equivalent estimate and elapsed time. The tasks use single-file snapshots. Dollar figures are independent of subscription charges. See [protocol](../bench/README.md).','',
  '| Case | Trial | Stock | Lean P1 |','|---|---:|---|---|']
for(const c of cases) {
  for(const trial of new Set(baseline.filter(r=>r.id===c.id).map(r=>r.trial))) {
    const a=find(c.id,'stock',trial), b=find(c.id,'P1',trial)
    assert(a && b,'Missing repeat partner')
    lines.push('| '+[c.id+(c.seed?' (seeded)':''),trial,cell(a),cell(b)].join(' | ')+' |')
  }
}
lines.push('','## Baseline totals','',
  '| Trials | Arm | Verified cases | Runs | Cost coverage | Total | Cost / verified case | Elapsed s | Uncached | Write 5m | Write 1h | Read | Output |',
  '|---|---|---|---|---|---|---|---|---|---|---|---|---|')
for(const first of [true,false]) for(const arm of ['stock','P1']) {
  const rs=baseline.filter(r=>r.arm===arm && (!first || r.trial===1))
  const {successes,covered,cost,perPass} = summarize(rs)
  const tokens=f=>rs.every(r=>Number.isFinite(f(r.usage)))?sum(rs,r=>f(r.usage)):'unknown'
  lines.push('| '+[first?'First':'All',arm,successes+'/'+cases.length,rs.length,covered+'/'+rs.length,
    money(cost),successes?money(perPass):'n/a',(sum(rs,r=>r.elapsedMs)/1000).toFixed(1),
    tokens(u=>u?.input),tokens(u=>u?.cache?.ephemeral_5m_input_tokens),tokens(u=>u?.cache?.ephemeral_1h_input_tokens),
    tokens(u=>u?.read),tokens(u=>u?.output)].join(' | ')+' |')
}
lines.push('','All trials count every attempt in the numerator and each passing case once. Repeats also incur cost on previously passing cases.',
  '', 'Pairs flagged for repeat by first-run noise criteria: '+(noisy.join(', ')||'none')+'.')
lines.push('', '## Where the work went', '',
  '| Arm, all baseline trials | Reads | Exact repeats | Extra reads | Tool result characters | Tool errors | Calls outside tool list | Repeat trial cost |',
  '|---|---|---|---|---|---|---|---|')
for(const arm of ['stock','P1']) {
  const rs=baseline.filter(r=>r.arm===arm)
  const repeats=rs.filter(r=>r.trial>1)
  const metrics=[arm,sum(rs,r=>r.reads),sum(rs,r=>r.repeatReads),sum(rs,r=>Math.max(0,r.reads-1)),
    sum(rs,r=>r.toolChars),sum(rs,r=>r.toolErrors),sum(rs,r=>r.calls.filter(t=>!r.tools.includes(t)).length),
    money(summarize(repeats).cost)]
  lines.push('| '+metrics.join(' | ')+' |')
}
lines.push('', 'Exploration uses Read call counts as a proxy. Exact repeats share path, offset and limit. Extra reads include distinct ranges and failed calls. Tool result size counts serialized JavaScript string units, not tokens. Calls outside the advertised tool list count attempts, not successful execution. Review and subagent spend cannot be attributed here. Tool error cost overlaps session cost.',
  '', '### First-run cost breakdown', '',
  'These are approximate differences from token counts at [Sonnet 5.5 standard rates](https://platform.claude.com/docs/en/about-claude/pricing). They explain the CLI estimate and are never added to it.', '',
  '| P1 minus stock | Tokens | Estimated USD |','|---|---:|---:|')
const first=baseline.filter(r=>r.trial===1)
for(const [name,field,price] of [
  ['Input',u=>u?.input,2],['5m writes',u=>u?.cache?.ephemeral_5m_input_tokens,2.5],
  ['1h writes',u=>u?.cache?.ephemeral_1h_input_tokens,4],['Cache reads',u=>u?.read,0.1],['Output',u=>u?.output,10]
]) {
  const delta = first.every(r=>Number.isFinite(field(r.usage))) ?
    sum(first,r=>(r.arm==='P1'?1:-1)*field(r.usage)) : null
  lines.push('| '+[name,delta??'unknown',delta===null?'unknown':(delta*price/1e6).toFixed(6)].join(' | ')+' |')
}
if(rows.some(r=>!['stock','P1'].includes(r.arm))) {
  lines.push('', '## Configuration probes', '',
    '| Snapshot | P1 | P2 | P3 | P4 Sonnet | P4 Haiku |','|---|---|---|---|---|---|')
  for(const id of ['dashboard','cache']) {
    const variants=['P1','P2','P3','P4','P4-haiku'].map(a=>find(id,a))
    assert(variants.every(Boolean),'Missing phase probe '+id)
    lines.push('| '+[id,...variants.map(cell)].join(' | ')+' |')
  }
  lines.push('', 'Compare adjacent columns only. P1–P4 change the runtime phase on Sonnet. The final comparison holds P4 fixed and changes only the executor model. P1 comes from the original baseline. These two probes cannot establish a routing policy. Advisor, delegation and parallel execution were unavailable. No cost for actual review or exploration agents was measured.')
}
writeFileSync(join(dir,local?'local.md':replay?replay+'-replay.md':'m2-results.md'),lines.join('\n')+'\n')
