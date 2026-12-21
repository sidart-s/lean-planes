import {readFileSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import {validateAttempts,followup} from '../fresh40/recovery.mjs'
const read=f=>readFileSync(new URL(f,import.meta.url),'utf8')
const prefix=process.argv.includes('--rerun')?'rerun/':''
const lines=f=>read(f==='controls.jsonl'?f:prefix+f).trim().split(/\r?\n/).map(s=>JSON.parse(s))
const manifest=read('tasks.json')
assert.equal(createHash('sha256').update(manifest).digest('hex'),'0542e4dd8fc4fa83866cb07fb03e88b6090e0e5b999cb21559bf3f043f27b804')
const tasks=JSON.parse(manifest),controls=lines('controls.jsonl'),replays=lines('replay.jsonl')
assert.equal(tasks.length,40)
for(const k of ['revision','id'])assert.equal(new Set(tasks.map(t=>t[k])).size,40)
const outcomes=[],usage=[]
let prior,eligible=tasks
for(const stage of ['main','second']){
 const events=lines(stage+'/receipts.jsonl'),attempts=lines(stage+'/attempts.jsonl')
 const calls=events.filter(r=>r.role)
 assert.equal(events.length,eligible.length+calls.length)
 assert.equal(attempts.length,calls.filter(r=>r.role==='writer').length)
 for(const r of calls){
  assert.equal(r.model,stage==='main'&&r.role==='writer'?'sonnet':'opus')
  assert.ok(Number.isFinite(r.usd)&&r.usd>=0&&r.usd<=.20)
  for(const k of ['read','write','input','output'])assert.ok(Number.isSafeInteger(r[k])&&r[k]>=0)
 }
 usage.push({stage,calls:calls.length,usd:calls.reduce((a,b)=>a+b.usd,0)})
 for(const t of eligible){
  const one=r=>r.id===t.id
  const group=events.filter(one),result=group.pop(),history=attempts.filter(one)
  assert.ok(history.every(r=>r.assisted===false))
  validateAttempts(t,history,group,result,prior?followup(t.id,prior.attempts,prior.events):[])
  outcomes.push({...result,stage})
 }
 prior={events,attempts}
 eligible=tasks.filter(t=>!outcomes.some(r=>r.id===t.id&&r.focusedPass))
}
assert.equal(replays.length,outcomes.filter(r=>r.focusedPass).length)
const results=tasks.map(t=>{
 const one=r=>r.id===t.id
 const c=controls.filter(one)
 assert.equal(c.length,1)
 assert.equal(c[0].base.status,'fail')
 assert.equal(c[0].reference.status,'pass')
 for(const arm of ['base','reference'])assert.equal(c[0][arm].tests,t.count)
 const runs=outcomes.filter(one),final=runs.at(-1),checks=replays.filter(one)
 assert.equal(checks.length,Number(final.focusedPass))
 if(checks.length){
  assert.equal(checks[0].digest,final.digest)
  assert.equal(checks[0].stage,final.stage)
  assert.equal(checks[0].checksPreserved,true)
  if(checks[0].passed)assert.ok(checks[0].summary.startsWith(t.count+' passed'))
 }
 const passed=checks[0]?.passed===true
 return {id:t.id,repo:t.repo,title:t.title,tests:t.count,first:passed&&runs.length===1&&final.attempt===1,
  main:passed&&runs.length===1,passed,attempts:runs.reduce((a,r)=>a+r.attempt,0),reason:passed?'verified':final.focusedPass?'replay':final.reason}
})
const stats=rs=>({assigned:rs.length,first:rs.filter(r=>r.first).length,main:rs.filter(r=>r.main).length,verified:rs.filter(r=>r.passed).length,checks:rs.reduce((a,r)=>a+(r.passed?r.tests:0),0)})
const summary={...stats(results),attempts:results.reduce((a,r)=>a+r.attempts,0),usage,repos:Object.fromEntries([...new Set(tasks.map(t=>t.repo))].map(repo=>[repo,stats(results.filter(r=>r.repo===repo))]))}
console.log(JSON.stringify(summary,null,2))
writeFileSync(new URL(prefix+'results.json',import.meta.url),JSON.stringify({summary,results},null,2))
