import test from 'node:test'
import assert from 'node:assert/strict'
import {reviewDecision} from '../scripts/m9/index.mjs'
import {rulesText, reviewRoute, parseReview} from '../hooks/lib.ts'
const valid = {verdict:'APPROVE', risk:'low', findings:[{file:'src/foo.ts',line:3,reason:'Matches acceptance tests'}]}
test('only a complete cited review can approve', () => {
  for (const [report,expected] of [
    [valid,'APPROVE'], [{...valid,verdict:'REVISE'},'REVISE'], [{...valid,verdict:'BLOCK'},'BLOCK'],
    [null,'INVALID'], [{...valid,extra:1},'INVALID'], [{...valid,findings:[]},'INVALID'],
    ...[{line:0},{line:1.2},{file:'../secret'},{reason:' '},{file:'/root'}].map(change=>[
      {...valid,findings:[{...valid.findings[0],...change}]},'INVALID'])
  ]) {
    const raw=JSON.stringify(report)
    const result=reviewDecision(raw)
    assert.equal(result.value,expected)
    assert.equal(reviewDecision(raw,{native:false}).value,expected)
    if(process.env.LEAN_M9_REQUIRED==='1') assert.equal(result.engine,'rust',result.reason)
  }
  assert.equal(reviewDecision('APPROVE foo:1').value,'INVALID')
})
test('review is risk gated, budgeted and independent of saved advisor state',()=>{
  assert.equal(reviewRoute(1,0,3),'off')
  assert.equal(reviewRoute(2,0,3),'ready')
  assert.equal(reviewRoute(3,3,3),'limit')
  for(const phase of [2,3,4]) {
    assert.equal(rulesText(phase,true),rulesText(phase,false))
    assert.doesNotMatch(rulesText(phase,true),/consult the advisor/i)
    assert.match(rulesText(phase,true),/security/)
  }
})

import {reviewEvidence} from '../scripts/claude.mjs'
test('a reviewer must actually read each cited file in the workspace',()=>{
  const note=JSON.stringify(valid)
  const read={type:'tool_use',name:'Read',input:{file_path:'src/foo.ts'}}
  assert.equal(reviewEvidence(note,[],process.cwd()),false)
  assert.equal(reviewEvidence(note,[read],process.cwd()),true)
  assert.equal(reviewEvidence(note,[read],process.cwd()+'/other'),true)
  assert.equal(reviewEvidence(note,[{...read,input:{file_path:'other.ts'}}],process.cwd()),false)
  assert.equal(reviewEvidence(note,[{...read,input:{file_path:'src/foo.ts',offset:4}}],process.cwd()),false)
  assert.equal(parseReview('APPROVE'), 'INVALID')
})

import {reserveReview,finishReview,emptyRun} from '../hooks/lib.ts'
test('reserve once, invalidate concurrent edits, count failures and stop at limit',()=>{
  const run={...emptyRun(),phase:'P2-review'}
  const first=reserveReview(run,2,100)
  assert.equal(first.reviewCalls,1)
  assert.equal(reserveReview(first,2,101),null)
  const edited=finishReview({...first,reviewDirty:true},'APPROVE',120)
  assert.equal(edited.reviewLast,'stale')
  assert.equal(edited.reviewApproved,0)
  const second=reserveReview(edited,2,130)
  const done=finishReview(second,'INVALID',152)
  assert.equal(done.reviewBlocked,1)
  assert.equal(done.reviewMs,22)
  assert.equal(reserveReview(done,2,200),null)
  assert.equal(finishReview(done,'APPROVE',300),done)
})

import {reportVerdict} from '../hooks/lib.ts'
test('withheld, incomplete or flagged reports never count as approvals',()=>{
  const text=JSON.stringify(valid)
  assert.equal(reportVerdict('completed',{text,review:'cleared'}),'APPROVE')
  for(const review of ['refused','flagged','unavailable']) {
    assert.equal(reportVerdict('completed',{text,review}),'INVALID')
  }
  assert.equal(reportVerdict('completed',{consumed:'intercepted'}),'INVALID')
  assert.equal(reportVerdict('stopped',{text}),'INVALID')
})

test('citation ranges reject malformed read arguments',()=>{
  const check=input=>reviewEvidence(JSON.stringify(valid),[{name:'Read',input:{file_path:'src/foo.ts',...input}}],process.cwd())
  assert.equal(check({offset:1,limit:'2'}),false)
  assert.equal(check({offset:1,limit:2}),false)
  assert.equal(check({offset:2,limit:2}),true)
})
