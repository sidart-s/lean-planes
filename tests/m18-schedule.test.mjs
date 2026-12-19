import test from 'node:test'
import assert from 'node:assert/strict'
import { replay } from '../bench/m18/replay.mjs'
import { tickets,expected,collisions,limits } from '../bench/m18/fixtures.mjs'

test('default serial and parallel retain identical supervised outcomes',async()=>{
  for(const width of [undefined,2]){
    const {result,peak,combined,retained}=await replay({width})
    assert.equal(result.status,'review')
    assert.equal(peak,width??1)
    assert.equal(result.elapsedMs,width?expected.parallelMs:expected.serialMs)
    assert.deepEqual(result.budget.spent,limits)
    assert.deepEqual(combined,expected.integrationOrder)
    assert.deepEqual(result.attempts.map(a=>a.parents),[[],[],['A','B']])
    assert.deepEqual(result.integration.map(c=>c.id),expected.checks)
    assert.equal(retained.length,3)
  }
})
for(const change of collisions) test('serialize '+JSON.stringify(change),async()=>{
  const items=[tickets[0],{...tickets[1],...change},tickets[2]]
  const {peak,result}=await replay({items,width:2})
  assert.equal(peak,1)
  assert.equal(result.status,'review')
})
for(const event of ['cancel','unknown','failed','conflict','stale','heldout-A','suite']){
  test('preserve siblings after '+event,async()=>{
    const {result,calls,retained}=await replay({width:2,event})
    assert.ok(result.status!=='review')
    assert.ok(retained.some(t=>t.startsWith('A-')))
    assert.ok(!retained.some(t=>t.startsWith('integration-')))
    if(['cancel','unknown','failed','conflict'].includes(event)) assert.ok(!calls.includes('C'))
    if(event==='unknown') assert.equal(result.budget.blocked,true)
    if(['heldout-A','suite'].includes(event)) assert.deepEqual(result.integration.map(c=>c.id),expected.checks)
  })
}
test('only one retry fits the shared allowance',async()=>{
  const {result,calls}=await replay({width:2,event:'retry'})
  assert.equal(calls.length,3)
  assert.equal(result.budget.spent.usd,0.3)
  assert.equal(result.status,'blocked')
})
test('reject graph errors before dispatch',async()=>{
  for(const dependsOn of [['missing'],['C']]){
    const {calls,result}=await replay({items:[{...tickets[0],dependsOn},...tickets.slice(1)]})
    assert.equal(calls.length,0)
    assert.equal(result.status,'blocked')
  }
})
test('dependency order wins over input order',async()=>{
  const {result,combined}=await replay({items:[tickets[2],tickets[0],tickets[1]],width:2})
  assert.deepEqual(combined,expected.integrationOrder)
  assert.deepEqual(result.integration.map(c=>c.id),expected.checks)
})
test('multiple ready writers cannot bypass a zero or invalid width',async()=>{
  for(const width of [0,-1,1.5,9]){
    const {result,calls}=await replay({width})
    assert.equal(result.status,'blocked')
    assert.equal(calls.length,0)
  }
})
