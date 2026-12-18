import test from 'node:test'
import assert from 'node:assert/strict'
import { needsRepeat, summarize } from './protocol.mjs'
import { cases } from './cases.mjs'
import { verify } from './verify.mjs'

const a = {id:'a', usd:1, elapsedMs:100, outcome:'pass', toolErrors:0}

test('repeat criteria are symmetric and include boundary values', () => {
  for (const delta of [{usd:1.5},{elapsedMs:200},{toolErrors:1},{outcome:'fail'}]) {
    const b = {...a,...delta}
    assert(needsRepeat(a,b) && needsRepeat(b,a))
  }
  assert(!needsRepeat(a,{...a,usd:1.49,elapsedMs:199}))
})

test('all attempts contribute cost, only distinct verified tasks count', () => {
  const failed = {...a,outcome:'fail'}
  const unknown = {...a,id:'b',outcome:'ungraded',usd:null}
  assert.deepEqual(summarize([a,a,failed,{...unknown,usd:1}]),{successes:1,covered:4,cost:4,perPass:4})
  assert.deepEqual(summarize([a,unknown]),{successes:1,covered:1,cost:null,perPass:null})
  assert.equal(summarize([failed]).perPass,null)
  assert.equal(summarize([{...a,usd:0}]).perPass,0)
})

test('invalid code, hangs and attempts at host access never pass', () => {
  for(const text of ['const x = ;','while(true){}','process.exit(0)'])
    assert.equal(verify(cases[0],text),'error')
})
