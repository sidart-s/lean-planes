import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import assert from 'node:assert/strict'
import {finalize} from './finalize.mjs'
import {accounting} from '../../scripts/automatic.mjs'
import {validateAttempts,followup} from './recovery.mjs'
const recovery=process.argv.includes('--recovery')
const rerun=recovery||process.argv.includes('--rerun')
const read=file=>readFileSync(join(import.meta.dirname,file),'utf8')
const rows=file=>read(file).trim().split(/\r?\n/).map(line=>JSON.parse(line))
const prefix=rerun?'rerun/':''
const tasks=JSON.parse(read('tasks.json')),events=rows(prefix+'receipts.jsonl'),modules=rows(prefix+'modules.jsonl')
const controls=rows(prefix+'controls.jsonl')
const attempts=rerun?rows(prefix+'attempts.jsonl'):[]
const baseline=rows('receipts.jsonl'),priorModules=rows('modules.jsonl')
const results=[],calls=[]
assert.equal(tasks.length,40)
assert.equal(new Set(tasks.map(t=>t.revision)).size,40)
assert.equal(new Set(tasks.map(t=>t.id)).size,40)
for(const t of tasks){
  const one=r=>r.id===t.id
  const control=controls.filter(one)
  assert.equal(control.length,1)
  assert.equal(control[0].base.status,'fail')
  assert.equal(control[0].reference.status,'pass')
  for(const k of ['base','reference'])assert.equal(control[0][k].tests,t.count)
  const group=events.filter(one)
  const outcome=group.pop()
  assert.equal(typeof outcome.passed,'boolean')
  assert.equal(outcome.expected,t.count)
  assert.equal(outcome.correct,outcome.passed?t.count:0)
  if(rerun)validateAttempts(t,attempts.filter(one),group,outcome)
  else assert.deepEqual(group.map(r=>r.role),outcome.passed?['writer','reviewer']:['writer'])
  assert.equal(outcome.passed,['APPROVE','REJECT'].includes(outcome.verdict))
  const focusedPass=outcome.passed&&outcome.verdict==='APPROVE'
  assert.equal(outcome.focusedPass,focusedPass)
  assert.ok(Number.isSafeInteger(outcome.ms)&&outcome.ms>0)
  for(const r of group){
    assert.ok(r.usd<=0.20)
    for(const k of ['input','read','write'])assert.ok(Number.isSafeInteger(r[k])&&r[k]>=0)
  }
  calls.push(...group)
  const broad=modules.filter(one)
  assert.equal(broad.length,Number(outcome.passed))
  const {approved}=finalize(outcome,broad[0],t.count)
  const previous=finalize(baseline.find(r=>one(r)&&r.reason),priorModules.find(one),t.count).approved
  results.push({id:t.id,approved,previous,attempt:outcome.attempt??1,reason:approved?'pass':focusedPass?'module':outcome.reason,
    reviewed:outcome.passed,ms:outcome.ms})
}
assert.equal(events.length,calls.length+tasks.length)
if(rerun)assert.equal(attempts.length,calls.filter(r=>r.role==='writer').length)
assert.equal(modules.length,results.filter(r=>r.reviewed).length)
const total=accounting(calls.map(c=>({usage:{...c,input:c.input+c.write+c.read}})))
assert.ok(total&&total.usd<=(rerun?14:16))
const sum=(a,k)=>a.reduce((n,r)=>n+r[k],0)
const passed=results.filter(r=>r.approved).length
if(recovery){
  assert.ok(!process.argv.includes('--assisted'))
  const next=rows('recovery/receipts.jsonl'),runs=rows('recovery/attempts.jsonl'),checks=rows('recovery/modules.jsonl')
  const eligible=events.filter(r=>r.focusedPass===false)
  const extra=next.filter(r=>r.role),added=[]
  assert.equal(next.length,eligible.length+extra.length)
  assert.equal(runs.length,extra.filter(r=>r.role==='writer').length)
  assert.equal(checks.length,next.filter(r=>r.passed).length)
  for(const r of extra){
    assert.equal(r.model,'opus')
    assert.ok(Number.isFinite(r.usd)&&r.usd>=0&&r.usd<=0.20)
    for(const k of ['input','read','write','output'])assert.ok(Number.isSafeInteger(r[k])&&r[k]>=0)
  }
  for(const {id} of eligible){
    const one=r=>r.id===id
    const t=tasks.find(one),group=next.filter(one),final=group.pop()
    const history=runs.filter(one)
    assert.ok(history.every(a=>a.assisted===false))
    validateAttempts(t,history,group,final,followup(id,attempts,events))
    const broad=checks.filter(one)
    assert.equal(broad.length,Number(final.passed))
    if(final.passed){
      const m=broad[0]
      if(finalize(final,m,t.count).approved){
        assert.equal(m.candidate.skipped,0)
        assert.equal(m.reference.skipped,0)
        added.push(id)
      }
    }
  }
  const verified=passed+added.length
  console.log(JSON.stringify({assigned:tasks.length,prior:passed,added,verified,percent:100*verified/tasks.length,
    remaining:results.filter(r=>!r.approved&&!added.includes(r.id)).map(r=>r.id),
    extraCalls:extra.length,extraUsd:sum(extra,'usd'),automaticUsd:total.usd+sum(extra,'usd')},null,2))
}
if(rerun&&process.argv.includes('--assisted')){
  const reviews=rows('rerun/assisted.jsonl')
  const checks=rows('rerun/assisted-modules.jsonl')
  const added=[]
  assert.equal(new Set(checks.map(m=>m.id)).size,checks.length)
  assert.equal(reviews.length,checks.length*2)
  for(const m of checks){
    const group=reviews.filter(r=>r.id===m.id)
    assert.equal(group.length,2)
    const [vote,result]=group
    assert.equal(vote.role,'reviewer')
    assert.equal(vote.model,'opus')
    assert.equal(result.assisted,true)
    assert.ok(!followup(m.id,attempts,events).has(result.digest))
    const t=tasks.find(task=>task.id===m.id)
    assert.notEqual(result.digest,t.hashes[t.file])
    const {approved}=finalize(result,m,t.count)
    if(approved){
      assert.equal(result.reviewFormat,true)
      added.push(m.id)
    }
  }
  const pilot=rows('rerun/pilot-usage.jsonl')
  const extra=reviews.filter(r=>r.role)
  console.log(JSON.stringify({automatic:passed,additionalAssisted:added,combined:passed+added.length,
    unverified:results.filter(r=>!r.approved&&!added.includes(r.id)).map(r=>r.id),
    assistedReviewUsd:sum(extra,'usd'),partialPilotRecordedUsd:sum(pilot,'usd'),
    totalRecordedUsd:total.usd+sum(extra,'usd')+sum(pilot,'usd')},null,2))
}
if(!recovery)console.log(JSON.stringify({assigned:results.length,passed,calls:calls.length,...total,uncached:sum(calls,'input'),
  firstPass:results.filter(r=>r.approved&&r.attempt===1).length,
  recovered:results.filter(r=>r.approved&&r.attempt>1).map(r=>r.id),
  retries:sum(results,'attempt')-tasks.length,
  fixed:results.filter(r=>r.approved&&!r.previous).map(r=>r.id),
  regressions:results.filter(r=>!r.approved&&r.previous).map(r=>r.id),
  reads:sum(calls,'read'),writes:sum(calls,'write'),perPass:passed?total.usd/passed:null,
  cumulativeTaskMs:sum(results,'ms'),moduleTests:sum(modules.map(r=>r.candidate),'count'),
  failures:results.filter(r=>!r.approved).map(r=>[r.id,r.reason])},null,2))
