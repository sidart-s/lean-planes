import test from 'node:test'
import assert from 'node:assert/strict'
import { encode } from '@toon-format/toon'
import { expected,grade } from './output.mjs'

test('accept exact semantics and reject truncated or malformed reports',()=>{
  for(const [format,pack] of Object.entries({toon:encode,json:JSON.stringify})) {
    assert.equal(grade(format,pack(expected)).status,'pass')
    assert.equal(grade(format,pack(expected.slice(1))).status,'schema')
    assert.equal(grade(format,pack(expected.map(r=>({...r,errors:'0'})))).status,'schema')
    assert.equal(grade(format,pack(expected.map(r=>({...r,extra:1})))).status,'schema')
    assert.equal(grade(format,pack(expected.map(r=>({...r,errors:99})))).status,'semantic')
    assert.equal(grade(format,pack([...expected].reverse())).status,'semantic')
  }
  assert.equal(grade('toon','[2]{task,outcome,errors}:\n  x,pass,0').status,'syntax')
  assert.equal(grade('json','not a document').status,'syntax')
})
