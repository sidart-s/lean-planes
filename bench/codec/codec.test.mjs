import test from 'node:test'
import assert from 'node:assert/strict'
import { fixtures, records } from './fixtures.mjs'
import { packet, project, measureKey, unpack } from './codec.ts'

test('all lossless fixtures round-trip, uncertain costs stay JSON', () => {
  for (const {data} of fixtures) {
    const p=packet('data',data)
    assert.equal(p.format,'json')
    assert.deepEqual(unpack(p),data)
  }
})
test('project before pricing and bind the decision to exact data and model', () => {
  const rows=records.map(r=>({...r,rawLog:'NEVER_INCLUDE',home:'private'}))
  assert.deepEqual(project(rows),records)
  const proof={key:measureKey(records),model:'claude-sonnet-5-5',json:700,toon:400,verified:true}
  const p=packet('runs',rows,proof)
  assert.equal(p.format,'toon')
  assert.deepEqual(unpack(p),records)
  assert(!p.text.includes('NEVER_INCLUDE'))
  for(const changed of [{verified:false},{model:'unknown'},{key:'stale'},{toon:701},{toon:0},{json:NaN}])
    assert.equal(packet('runs',rows,{...proof,...changed}).format,'json')
  assert.equal(packet('runs',rows.slice(1),proof).format,'json')
})
test('preserve code and patches byte for byte and reject lossy input', () => {
  for(const kind of ['code','patch']) {
    const input='--- a\r\n+++ b\r\n+  const a = "☕"\r\n'
    assert.equal(unpack(packet(kind,input)),input)
  }
  for(const x of [{x:undefined},[NaN],{n:-0},new Date(),[Infinity]])
    assert.throws(()=>packet('data',x))
  assert.throws(()=>project([{task:'incomplete'}]))
})

test('do not interpret ambiguous cells or Unicode as syntax', () => {
  const data=['true','007','42','a,b','A\nB','☕','',null,false,0].map((value,i)=>({i,value}))
  const json=packet('data',data)
  assert.equal(json.format,'json')
  assert.deepEqual(unpack(json),data)
  assert.throws(()=>unpack({format:'toon',text:'[2]{i,value}:\n  0,true'}))
  assert.throws(()=>unpack({format:'unknown',text:'{}'}))
})

test('uniform benchmark projection excludes local paths, commands, and logs', () => {
  const extra={repo:'local-path', command:'irrelevant',log:'private'}
  const row={...records[0],...extra}
  assert.deepEqual(project([row]),[records[0]])
  assert.equal(packet('runs',[row]).text,JSON.stringify([records[0]]))
})
