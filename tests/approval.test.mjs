import unittest from 'node:test'
import assert from 'node:assert/strict'
import {adjudicate} from '../scripts/approval.mjs'
import {readFileSync} from 'node:fs'
unittest('two erroneous model endorsements cannot become approvals',()=>{
  const rows=readFileSync(new URL('../bench/m19/worktrees.jsonl',import.meta.url),'utf8').trim().split(/\r?\n/).map(x=>JSON.parse(x))
  const mistakes=rows.filter(r=>r.arm==='fixed'&&r.approved&&r.correct<5)
  assert.equal(mistakes.length,2)
  for(const r of mistakes)assert.equal(adjudicate({required:true,verdict:'APPROVE',passed:true,correct:r.correct,expected:5}).approved,false)
})
unittest('require a complete independent pass, separate skipped reviews from approval',()=>{
  const valid={required:true,verdict:'APPROVE',passed:true,correct:5,expected:5}
  assert.deepEqual(adjudicate(valid),{approved:true,verified:true})
  for(const change of [{passed:false},{passed:'true'},{correct:6},{expected:0,correct:0},
    {expected:1.5,correct:1.5},{verdict:'REJECT'},{verdict:undefined},{required:undefined},{required:false}]){
    assert.deepEqual(adjudicate({...valid,...change}),{approved:false,verified:false})
  }
  assert.deepEqual(adjudicate({...valid,required:false,verdict:undefined}),{approved:false,verified:true})
})

unittest('fresh live replay blocks all three incorrect files before reviewer dispatch',()=>{
  const rows=readFileSync(new URL('../bench/production/approval-replay.jsonl',import.meta.url),'utf8')
    .trim().split(/\r?\n/).map(line=>JSON.parse(line))
  const outcomes=rows.filter(r=>r.required)
  assert.equal(outcomes.length,6)
  const misses=outcomes.filter(r=>r.correct<5)
  assert.equal(misses.length,3)
  for(const r of outcomes){
    assert.equal(rows.some(c=>c.file===r.file&&c.role==='reviewer'),r.correct===5)
    const gate=adjudicate({...r,expected:5})
    assert.equal(r.approved,gate.approved)
    assert.equal(r.verified,gate.verified)
  }
  assert.equal(misses.filter(r=>r.approved).length,0)
})
