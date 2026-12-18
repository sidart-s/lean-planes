import assert from 'node:assert/strict'
import test from 'node:test'
import { respond, summary } from './adapter.mjs'
import { unpack } from './codec.ts'
import { fixtures } from './fixtures.mjs'

test('MCP and local expose identical controlled summaries',()=>{
  const rpc=(method,params)=>respond({jsonrpc:'2.0',id:1,method,params})
  assert.equal(rpc('tools/list').result.tools.length,1)
  for (const fixture of ['uniform','small']) {
    const p=summary(fixture)
    assert.deepEqual(unpack(p),fixtures.find(c=>c.id===fixture).data)
    const result=rpc('tools/call',{name:'summary',arguments:{fixture}}).result
    assert.deepEqual(result.content,[{type:'text',text:p.text}])
  }
  for (const args of [{fixture:'../file'},{fixture:'uniform',path:'secret'},{fixture:'__proto__'},{}])
    assert.equal(rpc('tools/call',{name:'summary',arguments:args}).error.code,-32602)
  assert.equal(rpc('tools/call',{name:'shell',arguments:{}}).error.code,-32602)
  assert.equal(rpc('resources/read',{}).error.code,-32601)
  assert.equal(respond({jsonrpc:'2.0',method:'notifications/initialized'}),null)
})
