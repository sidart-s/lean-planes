import test from 'node:test'
import assert from 'node:assert/strict'
import { choose, accounting } from '../scripts/automatic.mjs'

const ticket={scope:'small',risk:'low',files:['src/budget.js']}
for(const [name,signal,expected] of [
  ['routine',{},['writer']],['search',{search:true},['explorer','writer','reviewer']],
  ['repeat',{failures:2},['explorer','writer','reviewer']],
  ['mandatory',{requireReview:true},['explorer','writer','reviewer']],
  ['unknown',{failures:null},['human']],['conflict',{conflict:true},['human']],
  ['exhaustion',{exhausted:true},['human']],['unknown usage',{unknownUsage:true},['human']],
  ['invalid evidence',{invalid:true},['human']],['ambiguity',{ambiguous:true},['human']]
]) test(name,()=>assert.deepEqual(choose(ticket,signal).steps,expected))

test('protected and sensitive decisions precede dispatch',()=>{
  for(const file of ['src/auth.js','src/budget.js'])
    assert.equal(choose({...ticket,files:[file]}, {},['budget']).state,'decision')
  assert.equal(choose({...ticket,risk:'high'}).state,'decision')
  assert.equal(choose({...ticket,risk:'unclear'}).state,'decision')
})
test('charge failed roles and flag missing receipts',()=>{
  const calls=[{role:'writer',ok:false,usage:{input:5,output:3,usd:0.2}},
    {role:'reviewer',ok:true,usage:{input:3,output:2,usd:0.1}}]
  const result=accounting(calls)
  assert.equal(result.input,8)
  assert.equal(result.output,5)
  assert.ok(Math.abs(result.usd-0.3)<1e-8)
  assert.equal(accounting([...calls,{usage:null}]),null)
})
test('reject unsafe receipt totals',()=>{
  for(const key of ['input','output','usd']){
    const usage={input:0,output:0,usd:0,[key]:key==='usd'?Number.MAX_VALUE:Number.MAX_SAFE_INTEGER}
    assert.equal(accounting([{usage},{usage}]),null)
  }
})
