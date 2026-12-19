import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { observe, current } from '../scripts/acceptance.mjs'

const hash = x=>createHash('sha256').update(x).digest('hex')
const files=['docs/help.md']
const checks=Object.fromEntries(('verification_complete reproducer_red_before reproducer_passes suite_passes '+
  'heldout_passes tests_not_weakened fixtures_untouched test_touched size_ok').split(' ').map(k=>[k,true]))
function fixture(){
  return {request:{id:'a',slices:[{ticket:'T',files:[...files],risk:'low'}]},
    ticket:{id:'T'},base:'base',head:'candidate',patchHash:hash('patch'),runnerBinding:'runner',
    grade:{level:'full',pass:true,checks:{...checks},review:[]},outcome:'review',
    limits:{input:100,output:100,usd:1,ms:100,attempts:3},total:{input:1,output:1,usd:0,ms:1,attempts:1}}
}
for(const [label,expected,edit] of [
  ['routine','eligible',()=>{}],
  ['red reason','review',r=>r.grade.review.push({code:'red-reason'})],
  ['retry','review',r=>r.total.attempts++],
  ['complex','review',(_,s)=>s.risk='medium'],
  ['unknown','checkpoint',(_,s)=>s.risk='unclear'],
  ['missing proof','checkpoint',r=>delete r.grade.checks.suite_passes],
  ['missing runner','checkpoint',r=>delete r.runnerBinding],
  ['unknown spend','checkpoint',r=>r.total.usd=null],
  ['exhausted','checkpoint',r=>r.total.ms=100],
  ['failed despite approval','blocked',r=>{r.approved=true;r.grade.checks.size_ok=false}],
  ['material choice','decision',(_,s)=>s.decision={}],
  ['contract','decision',(_,s)=>s.risk='high'],
  ['planned workflow','decision',(_,s)=>s.files.push('.github/workflows/deploy.yml')],
  ['undeclared','blocked',(_,s,d)=>d.push('docs/other.md')],
  ['secret','blocked',(_,s,d)=>d.push('.env')],
  ['permissions','blocked',(_,s,d)=>d.push('src/auth/permissions.ts')],
  ['empty','checkpoint',(_,s,d)=>d.pop()],
  ['traversal','blocked',(_,s,d)=>d.push('docs/../secret')]
]) test(label,()=>{
  const r=fixture(), d=[...files]
  edit(r,r.request.slices[0],d)
  const result=observe(r,d,hash)
  assert.equal(result.prediction,expected)
  assert.equal(result.mode,'observe')
  assert.deepEqual(result.grants,[])
})
for(const action of ['push','merge','publish','deploy','transfer','spend','other'])
  test(action,()=>{
    const result=observe(fixture(),files,hash,action)
    assert.equal(result.prediction,'authorization')
    assert.deepEqual(result.grants,[])
  })
test('freshness requires the complete original observation',()=>{
  const original=observe(fixture(),files,hash)
  assert.ok(current(original,observe(fixture(),files,hash)))
  for(const key of Object.keys(original.binding)){
    const changed=JSON.parse(JSON.stringify(original))
    delete changed.binding[key]
    assert.ok(!current(original,changed))
    assert.ok(!current(changed,original))
    changed.binding[key]='stale'
    assert.ok(!current(changed,original))
  }
  for(const edit of [r=>r.base+='2',r=>r.request.id+='2',r=>r.patchHash=hash('edit'),
    r=>r.head+='2',r=>r.grade.ms=4,r=>r.runnerBinding+='2']){
    const r=fixture()
    edit(r)
    assert.ok(!current(original,observe(r,files,hash)))
  }
})

test('fractional counters cannot qualify for observation',()=>{
  for(const field of ['input','output','attempts']){
    const report=fixture()
    report.total[field]+=0.5
    assert.equal(observe(report,files,hash).prediction,'checkpoint')
  }
})

test('pending v2 reports retain mandatory review and original bindings',()=>{
  const report=fixture()
  report.request.slices[0].design={requireReview:true}
  const saved=observe(report,files,hash,'local','local-v2')
  assert.equal(saved.prediction,'review')
  assert.equal(current(saved,observe(report,files,hash,'local','local-v2')),true)
  assert.equal(current(saved,observe(report,files,hash)),false)
})
