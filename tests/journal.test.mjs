import test from 'node:test'
import assert from 'node:assert/strict'
import { begin, finishAttempt, interrupted } from '../scripts/journal.mjs'

const job=()=>({pid:42,since:123,total:{input:0,output:0,usd:0,ms:0,attempts:0}})
const allowance={input:20,output:10,usd:1,ms:1000}
const restart=s=>JSON.parse(JSON.stringify(s))

test('journal snapshots reservation, lease and one final charge',()=>{
  const s=job(), remaining={...allowance}
  begin(s,'a','writing',remaining)
  remaining.usd=0
  assert.throws(()=>begin(s,'b','writing',allowance))
  s.total.usd=0.2
  s.usage={usd:0.2,input:3,output:2}
  finishAttempt(s,'written','done')
  const saved=restart(s.journal)
  finishAttempt(s,'failed','late')
  assert.throws(()=>begin(s,'a','verifying',allowance))
  s.total.usd=1
  s.usage.input=20
  assert.deepEqual(saved,s.journal)
  const [entry]=saved
  assert.deepEqual(entry.lease,{pid:42,since:123})
  assert.equal(entry.reservation.usd,1)
  assert.equal(entry.before.usd,0)
  assert.equal(entry.result.total.usd,0.2)
  assert.equal(entry.result.usage.input,3)
  assert.equal(entry.result.status,'written')
  begin(s,'b','verifying',allowance)
  finishAttempt(s,'review')
  assert.equal(s.journal[1].result.usage,null)
})

for(const [phase,target] of Object.entries({
  preparing:'retry',writing:'blocked',verifying:'written',accepting:'review'
})) test('interrupt '+phase+' after restart',()=>{
  const s=job()
  s.status=phase
  begin(s,'a',phase,allowance)
  const loaded=restart(s)
  assert.equal(interrupted(loaded),target)
  assert.equal(interrupted(loaded),target)
  finishAttempt(loaded,'paused','interrupted')
  assert.equal(loaded.journal[0].interrupted,true)
  if(['preparing','verifying'].includes(phase)){
    begin(loaded,'b',phase,allowance)
    assert.equal(interrupted(restart(loaded)),'blocked')
  }
})

test('legacy recovery records interruption without inventing a reservation',()=>{
  const s={...job(),status:'verifying'}
  assert.equal(interrupted(s),'written')
  finishAttempt(s,'paused')
  assert.equal(s.journal[0].reservation,null)
  begin(s,'next','verifying',allowance)
  assert.equal(interrupted(s),'blocked')
  assert.equal(interrupted({status:'writing'}),'blocked')
  assert.equal(interrupted({status:'unknown'}),'blocked')
})

test('unknown or negative reservation cannot start',()=>{
  for(const usd of [null,NaN,-1,Infinity])
    assert.throws(()=>begin(job(),'bad','writing',{...allowance,usd}))
})
