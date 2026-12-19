import test from 'node:test'
import assert from 'node:assert/strict'
import { freezeDesign, visible, combine, proof, counts } from '../scripts/independent.mjs'

const files=['src/budget.mjs','tests/budget.test.mjs']
const verify=['reproducer-T-001','suite','heldout-T-001']
const slice={ticket:'T-001',name:'budget',files,verify,expected:'sum',negative:'reject negatives'}
const red={[files[1]]:'protected canary'}
const settings={protect:['tests/fixtures'],intents:{budget:{red,requireReview:true}}}
const design=()=>freezeDesign(slice,settings)
const request={id:'a',slices:[{...slice,design:design()}]}
const job={ticket:{id:slice.ticket,verify},request}
const green={[files[0]]:'fix'}
const tap=(pass,fail=0,skipped=0)=>counts(`# tests ${pass+fail+skipped}
# pass ${pass}
# fail ${fail}
# cancelled 0
# skipped ${skipped}
# todo 0`)
const grade=()=>({pass:true,level:'full',redEvidence:{exit:1,assertion:true,counts:tap(0,1)},
  results:verify.map(id=>({id,status:'pass',exit:0,timedOut:false,signal:null,counts:tap(2)}))})

test('source only and no hidden metadata',()=>{
  assert.deepEqual(visible(job),{id:'T-001',expected:'sum',negative:'reject negatives',files:[files[0]]})
  assert.deepEqual(combine(job,{green,usage:{}}),{red,green})
})
for(const bad of [{green,red},{green,pass:true},{green,verdict:{}},{green:red},{green:{'tests/fixtures/x':'edit'}}])
  test('untrusted proposal '+JSON.stringify(bad),()=>assert.throws(()=>combine(job,bad)))
for(const invalid of [{},{red:green},{red,requireReview:'no'}])
  test('bad design '+JSON.stringify(invalid),()=>assert.throws(()=>freezeDesign(slice,{...settings,intents:{budget:invalid}})))
test('protected source excluded',()=>assert.throws(()=>freezeDesign(slice,{...settings,protect:['src']})))
test('complete independent evidence',()=>assert.equal(proof(job,grade()),null))
for(const [name,edit] of [
  ['missing',g=>g.results.pop()],['duplicate',g=>g.results[2]=g.results[1]],
  ['timeout',g=>g.results[1].timedOut=true],['skip',g=>g.results[1].counts=tap(1,0,1)],
  ['zero',g=>g.results[0].counts=tap(0)],['red passed',g=>g.redEvidence.counts=tap(1)],
  ['hidden regression',g=>g.results[2].status='fail'],['missing summary',g=>g.results[2].counts=counts('ok')],
  ['altered fixtures',g=>g.pass=false],['wrong exit',g=>g.results[1].exit=1],
  ['missing module',g=>g.redEvidence.assertion=false]
]) test(name,()=>{const g=grade();edit(g);assert.ok(proof(job,g))})
