import test from 'node:test'
import assert from 'node:assert/strict'
import {finalize} from '../bench/production/finalize.mjs'
const digest='a'.repeat(64),id='sample'
const focused={id,digest,passed:true,correct:5,expected:5,verdict:'APPROVE'}
const suite={digest,count:700,passed:true,failed:[]}
const broad={id,checksPreserved:true,candidate:suite,reference:{...suite,digest:'b'.repeat(64)}}
test('broader validation binds the tested content and requires complete passing controls',()=>{
  assert.equal(finalize(focused,broad,5).approved,true)
  for(const candidate of [null,{...suite,count:699},{...suite,failed:['bad']},{...suite,passed:false},{...suite,digest:'c'.repeat(64)}]){
    assert.equal(finalize(focused,{...broad,candidate},5).approved,false)
  }
  for(const change of [{checksPreserved:false},{checksPreserved:undefined},{id:'other'},{reference:null},{reference:{...suite,passed:false}}]){
    assert.equal(finalize(focused,{...broad,...change},5).approved,false)
  }
  for(const change of [{correct:4},{passed:false},{verdict:'REJECT'},{expected:4},{verdict:undefined}]){
    assert.equal(finalize({...focused,...change},broad,5).approved,false)
  }
  assert.equal(finalize(focused,undefined,5).approved,false)
})
