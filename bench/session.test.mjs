import test from 'node:test'
import assert from 'node:assert/strict'
import { warning, warnAt, usageFor } from './session.mjs'

test('warning only anticipates rapid growth and never delays the fixed threshold', () => {
  assert.equal(warnAt([10,20,35],45,false),null)
  assert.equal(warnAt([10,20,35],45,true),35)
  assert.equal(warnAt([12,13,14,15],45,true),null)
  assert.equal(warnAt([50],45,true),50)
  assert.equal(warning(25,15,45,true),false)
  assert.equal(warning(35,30,45,true),false)
  assert.equal(warning(45,43,45,false),true)
  assert.equal(warning(45,43,45,true),true)
})

test('sum turns once per assistant message and retain unknown cache coverage', () => {
  const usage={input_tokens:3,output_tokens:4,cache_read_input_tokens:5,cache_creation_input_tokens:6,
    cache_creation:{ephemeral_1h_input_tokens:6,ephemeral_5m_input_tokens:0}}
  const event={type:'assistant',message:{id:'a',usage}}
  const next={type:'assistant',message:{id:'b',usage}}
  const m=usageFor([event,event,next])
  assert.equal(m.input,6)
  assert.equal(m.output,8)
  assert.equal(m.read,10)
  assert.equal(m.write,12)
  assert.equal(usageFor([]),null)
  assert.equal(usageFor([{type:'assistant',message:{id:'c'}}]),null)
})
