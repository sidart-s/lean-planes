import test from 'node:test'
import assert from 'node:assert/strict'
import { retrieve } from '../scripts/context17.mjs'

const files={'z.js':'use(foo)','src/a.js':'function foo(){}','b.md':'notes'}
const required=['foo']
const query={files,required}

test('scope includes all matching files in stable order',()=>{
  const r=retrieve(query)
  assert.equal(r.ok,true)
  assert.deepEqual(Object.keys(r.files),['src/a.js','z.js'])
  assert.equal(r.retried,false)
  assert.equal(retrieve({...query,index:r.index}).index,r.index)
})
test('full control includes unrelated allowed inputs',()=>{
  const r=retrieve({...query,mode:'full'})
  assert.deepEqual(Object.keys(r.files),['b.md','src/a.js','z.js'])
})
test('edits, renames and deletions invalidate cached matches',()=>{
  const {index}=retrieve(query)
  for(const next of [{...files,'z.js':'use(bar)'},{'a.js':'foo'},{'src/a.js':'foo'}]){
    const r=retrieve({files:next,required,index})
    assert.equal(r.invalidated,true)
    assert.equal(Object.hasOwn(r.files,'z.js'),false)
  }
})
test('cache cannot inject evidence or override another request',()=>{
  const {index}=retrieve(query)
  const fake={...index,paths:['private.key']}
  assert.equal(retrieve({...query,index:fake}).invalidated,true)
  assert.deepEqual(retrieve({...query,index,required:['notes']}).files,{'b.md':'notes'})
})
test('missing evidence retries once on a complete replacement snapshot',()=>{
  let calls=0
  const r=retrieve({...query,required:['bar'],discover:()=>{calls++;return {'new.js':'bar'}}})
  assert.equal(calls,1)
  assert.equal(r.retried,true)
  assert.deepEqual(r.files,{'new.js':'bar'})
})
test('both modes withhold incomplete results even after retry',()=>{
  for(const mode of ['scoped','full']){
    const r=retrieve({...query,mode,required:['foo','bar'],discover:()=>files})
    assert.equal(r.ok,false)
    assert.deepEqual(r.missing,['bar'])
    assert.deepEqual(r.files,{})
  }
})
test('invalid evidence or unsafe inputs fail closed',()=>{
  for(const bad of [{mode:'auto'},{required:[]},{required:[' ']},{files:{'../a':'foo'}},
    {files:{'/a':'foo'}},{files:{'a.js':null}},{files:new Map()},{files:{'a/.git/config':'foo'}}])
    assert.throws(()=>retrieve({...query,...bad}))
})
