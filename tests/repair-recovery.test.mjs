import test from 'node:test'
import assert from 'node:assert/strict'
import {diagnostic,proposal,review} from '../bench/production/recovery.mjs'
test('diagnostics discard traceback source and include the actionable failure',()=>{
  const text='FAIL: test_zero (tests.t.C.test_zero)\n  File "/private/task.py"\n    self.assertEqual(secret,3)\nAssertionError: wrong length\n'
  assert.equal(diagnostic(text),'FAIL: test_zero\nAssertionError: wrong length')
  assert.equal(diagnostic('secret'), 'No usable diagnostic')
})
test('retry requires a new candidate and cannot override a failed review',()=>{
  const prior=new Set(['old'])
  assert.equal(proposal('old','base',prior),false)
  assert.equal(proposal('base','base',prior),false)
  assert.equal(proposal('fresh','base',prior),true)
  assert.equal(review('APPROVE with caveats'),'REJECT')
  assert.equal(review('REJECT: bad output'),'REJECT')
  assert.equal(review('APPROVE'),'APPROVE')
})
import {validateAttempts} from '../bench/production/recovery.mjs'
test('replay requires all calls, rejects duplicate review and additional attempts after a pass',()=>{
  const t={id:'task',file:'file',count:4,hashes:{file:'0'.repeat(64)}}
  const calls=[1,2].flatMap(attempt=>['writer','reviewer'].map(role=>({id:t.id,attempt,role})))
  const attempts=[1,2].map(attempt=>({id:t.id,attempt,digest:String(attempt).repeat(64),passed:true,correct:4,expected:4,
    ms:attempt*100,verdict:attempt===1?'REJECT':'APPROVE',reviewFormat:true,focusedPass:attempt===2,reason:attempt===1?'review':'passed'}))
  validateAttempts(t,attempts,calls,attempts[1])
  assert.throws(()=>validateAttempts(t,attempts,calls.slice(1),attempts[1]))
  for(const delta of [{digest:attempts[1].digest},{verdict:'APPROVE',focusedPass:true},{correct:0},{digest:t.hashes.file}]){
    assert.throws(()=>validateAttempts(t,[{...attempts[0],...delta},attempts[1]],calls,attempts[1]))
  }
})
import {followup} from '../bench/production/recovery.mjs'
test('assisted repairs require a recorded failure and cannot resubmit an earlier proposal',()=>{
  const first={id:'case',digest:'old',focusedPass:false,reason:'review'}
  assert.deepEqual([...followup('case',[first],[first])],['old'])
  assert.throws(()=>followup('case',[],[]))
  assert.throws(()=>followup('case',[first],[{...first,focusedPass:true}]))
  assert.throws(()=>followup('case',[first],[{...first,digest:'different'}]))
})
