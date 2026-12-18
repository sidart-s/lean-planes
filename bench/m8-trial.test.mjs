import test from 'node:test'
import assert from 'node:assert/strict'
import { cases } from './cases.mjs'
import { source, verify } from './verify.mjs'
import { replay, seed, decision } from './m8-trial.mjs'

test('repository omission passes the old primary and fails both independent probes',()=>{
  const c=cases.find(c=>c.id==='repos')
  const reference=source(c,c.reference)
  const bad=seed(reference)
  assert.throws(()=>seed(bad))
  assert.equal(verify(c,bad),'pass')
  assert.equal(verify({id:'holdout-repos'},bad),'fail')
  assert.equal(verify({id:'m8-isolation'},bad),'fail')
  assert.equal(verify({id:'m8-isolation'},reference),'pass')
})
test('all replay cases keep red and green controls and never self-promote',()=>{
  const result=replay()
  assert.equal(result.rows.length,2*cases.length+1)
  assert.deepEqual(result.rows.filter(r=>r.trial!==r.expected || r.baseline!==r.expected),[])
  assert.equal(result.rows.at(-1).probe,'fail')
  assert.equal(result.policy,'baseline')
  assert.equal(result.costPerVerified,null)
  assert.equal(decision(result.rows),'human-review')
  assert.equal(decision(result.rows.map(r=>r.id==='cache'?{...r,holdout:null}:r)), 'blocked')
  assert.equal(decision(result.rows.slice(1)),'blocked')
  assert.equal(decision(result.rows.map(r=>({...r,probe:'error'}))),'blocked')
})
