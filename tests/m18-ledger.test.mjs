import test from 'node:test'
import assert from 'node:assert/strict'
import { ledger } from '../scripts/m18/ledger.mjs'

const budget={attempts:1,input:5,output:3,usd:0.1}
const cap={attempts:2,input:10,output:6,usd:0.2}
const ticket=id=>({id,files:['src/'+id+'.js'],contracts:[],outputs:[],resources:[],budget})
for(const [k,path] of [['files','SRC/a.js'],['outputs','src'],['contracts','src/a.js/type']]){
  test('overlap '+k,()=>{
    const l=ledger(cap)
    assert.ok(l.reserve(ticket('a')))
    assert.equal(l.reserve({...ticket('b'),[k]:[path]}),false)
    assert.ok(l.reserve(ticket('b')))
  })
}
test('shared resources serialize and reservations are snapshots',()=>{
  const l=ledger(cap)
  const a={...ticket('a'),resources:['database'],budget:{...budget}}
  assert.ok(l.reserve(a))
  a.resources.pop()
  a.budget.input=0
  const b={...ticket('b'),resources:['Database']}
  assert.equal(l.reserve(b),false)
  assert.equal(l.snapshot().reserved.input,5)
  assert.ok(l.settle('a',budget))
  assert.ok(l.reserve(b))
})
test('retry races share one remaining slot and exact decimal allowance',()=>{
  const l=ledger({attempts:3,input:15,output:9,usd:0.3})
  for(const id of ['a','b']) assert.ok(l.reserve(ticket(id)))
  for(const id of ['a','b']) assert.ok(l.settle(id,budget))
  assert.ok(l.reserve(ticket('a')))
  assert.equal(l.reserve(ticket('b')),false)
  assert.ok(l.settle('a',budget))
  assert.equal(l.snapshot().spent.usd,0.3)
  assert.throws(()=>l.settle('a',budget))
})
for(const key of Object.keys(cap)) test('reserve '+key+' before dispatch',()=>{
  const l=ledger({...cap,[key]:budget[key]})
  assert.ok(l.reserve(ticket('a')))
  assert.equal(l.reserve(ticket('b')),false)
  assert.deepEqual(l.snapshot().active,['a'])
})
for(const usage of [null,{...budget,usd:0.15},{...budget,input:-1},{...budget,attempts:0}]){
  test('unknown or excessive spend blocks new work '+JSON.stringify(usage),()=>{
    const l=ledger(cap)
    l.reserve(ticket('a'))
    assert.equal(l.settle('a',usage),false)
    assert.ok(l.snapshot().blocked)
    assert.equal(l.reserve(ticket('b')),false)
  })
}
test('invalid claims rejected before reserving',()=>{
  const l=ledger(cap)
  for(const f of ['../x','src//x','src/./x','src\\x','x.','/x','src/.git/config','src/x '])
    assert.throws(()=>l.reserve({...ticket('a'),files:[f]}))
  assert.throws(()=>l.reserve({...ticket('a'),budget:{...budget,attempts:0}}))
  assert.deepEqual(l.snapshot().active,[])
})
