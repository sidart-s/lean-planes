import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import assert from 'node:assert/strict'
import { tickets } from './tickets.mjs'
import { root, source } from './verify.mjs'
import { sha } from './protocol.mjs'
import { preflight } from '../scripts/ticket.mjs'
import { models } from '../scripts/claude.mjs'

const local=process.argv.includes('--local')
const path=join(root,local?'bench/local-routing':'evidence/m5-routing')
const rows=readFileSync(path+'.jsonl','utf8').trim().split('\n').map(JSON.parse)
const policies=['fixed','adaptive']
const accepted=r=>r.status==='verified'
const verified=r=>accepted(r) && r.hidden==='pass'
const missed=r=>accepted(r) && r.hidden==='fail'
const usd=n=>Number.isFinite(n)?'$'+n.toFixed(5):'unknown'
const sum=(rs,key)=>rs.every(r=>r.calls.every(c=>c.usage!==null)) ? rs.reduce((s,r)=>s+r.spent[key],0):null
assert.equal(rows.length,policies.length*tickets.length)
const lines=['# M5 fixed and adaptive ticket replay','',
  'Each row includes the cost of all dispatched roles and retries. A verified success requires primary acceptance, required review and the undisclosed probe. An accepted change that fails the probe counts as a missed defect. A handoff earns no credit.',
  '', '| Case | Policy | Reason | Calls in order | Primary gate | Holdout | First pass | USD | Elapsed s |',
  '|---|---|---|---|---|---|---|---:|---:|']
for(const {c,text,protectedPaths} of tickets) for(const policy of policies) {
  const r=rows.find(x=>x.case===c.id && x.policy===policy)
  const {plan}=preflight(text,{policy,protectedPaths})
  assert.deepEqual(r.plan,plan)
  assert.equal(r.ticket,sha(text))
  assert.equal(r.snapshot,sha(source(c)))
  assert.deepEqual(r.models,models)
  assert.equal(r.version,'2.1.337 (Claude Code)')
  assert(['pass','fail'].includes(r.hidden), 'Holdout unavailable')
  assert(['verified','handoff'].includes(r.status))
  assert([0,1].includes(r.retries))
  const expected=plan.steps.flatMap(role=>role==='writer'?Array(1+r.retries).fill(role):[role])
  assert.deepEqual(r.calls.map(call=>call.role),accepted(r)?expected:expected.slice(0,r.calls.length))
  assert.equal(r.reason==='passed',accepted(r))
  if(accepted(r)) {
    assert.equal(r.checks.length,1+r.retries)
    assert.equal(r.checks.at(-1)?.passed,true)
    assert(r.spent.usd<0.50)
    assert(r.checks.slice(0,-1).every(check=>!check.passed))
    assert.notEqual(r.patch,r.snapshot)
    if(plan.steps.includes('reviewer')) assert.equal(r.calls.at(-1).approved,true)
    assert(r.calls.every(call=>call.ok && call.usage))
    assert.equal(r.firstPass,r.retries===0)
  }
  for(const k of ['input','output','usd'])
    assert.equal(r.spent[k],r.calls.reduce((s,a)=>s+(a.usage?.[k]??0),0))
  lines.push('| '+[c.id,policy,plan.reason,r.calls.map(a=>a.role).join(' → '),r.reason,r.hidden,
    r.firstPass && verified(r),usd(sum([r],'usd')),(r.elapsedMs/1000).toFixed(1)].join(' | ')+' |')
}
lines.push('','| Policy | First pass | Verified | Handoffs | Missed defects | Retries | Cost coverage | USD total | USD per verified | Input incl. cache | Output | Seconds |',
  '|---|---|---|---|---|---|---|---|---|---|---|---|')
for(const policy of policies) {
  const rs=rows.filter(r=>r.policy===policy)
  const count=f=>rs.filter(f).length
  const n=count(verified),cost=sum(rs,'usd')
  lines.push('| '+[policy,count(r=>verified(r)&&r.firstPass)+'/'+rs.length,n+'/'+rs.length,
    count(r=>!accepted(r)),count(missed),rs.reduce((s,r)=>s+r.retries,0),
    count(r=>r.calls.every(c=>c.usage!==null))+'/'+rs.length,usd(cost),!n?'n/a':cost===null?'unknown':usd(cost/n),
    sum(rs,'input')??'unknown',sum(rs,'output')??'unknown',(rs.reduce((s,r)=>s+r.elapsedMs,0)/1000).toFixed(1)].join(' | ')+' |')
}
const losses=rows.filter(r=>r.policy==='adaptive' && !verified(r) &&
  rows.some(x=>x.case===r.case && x.policy==='fixed' && verified(x)))
lines.push('', 'Adaptive losses against fixed: '+(losses.map(r=>r.case).join(', ')||'none')+'.',
  '', 'The reference schedule runs a Haiku explorer, Sonnet writer and Opus reviewer on every passing edit. Adaptive uses the same checks, models and limits. Cache pricing is protected by configuration. Repository identity is broad and high risk. These are four single-file pilots. Neither policy changes the interactive plugin. The independent M2 control uses the pinned original P1 workflow.')
writeFileSync(path+'.md',lines.join('\n')+'\n')
