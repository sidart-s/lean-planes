import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import assert from 'node:assert/strict'
import {finalize} from './finalize.mjs'
import {accounting} from '../../scripts/automatic.mjs'
const read=file=>readFileSync(join(import.meta.dirname,file),'utf8')
const rows=file=>read(file).trim().split(/\r?\n/).map(line=>JSON.parse(line))
const tasks=JSON.parse(read('tasks.json')),events=rows('receipts.jsonl'),modules=rows('modules.jsonl')
const controls=rows('controls.jsonl')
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
  assert.deepEqual(group.map(r=>r.role),outcome.passed?['writer','reviewer']:['writer'])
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
  results.push({id:t.id,approved,reason:approved?'pass':focusedPass?'module':outcome.reason,
    reviewed:outcome.passed,ms:outcome.ms})
}
assert.equal(events.length,calls.length+tasks.length)
assert.equal(modules.length,results.filter(r=>r.reviewed).length)
const total=accounting(calls.map(c=>({usage:{...c,input:c.input+c.write+c.read}})))
assert.ok(total&&total.usd<=16)
const sum=(a,k)=>a.reduce((n,r)=>n+r[k],0)
const passed=results.filter(r=>r.approved).length
console.log(JSON.stringify({assigned:results.length,passed,calls:calls.length,...total,uncached:sum(calls,'input'),
  reads:sum(calls,'read'),writes:sum(calls,'write'),perPass:passed?total.usd/passed:null,
  cumulativeTaskMs:sum(results,'ms'),moduleTests:sum(modules.map(r=>r.candidate),'count'),
  failures:results.filter(r=>!r.approved).map(r=>[r.id,r.reason])},null,2))
