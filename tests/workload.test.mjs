import test from 'node:test'
import assert from 'node:assert/strict'
import {mask,grade,files} from '../bench/m19/workload.mjs'
import {readFileSync} from 'node:fs'
test('freeze 30 missing values and reject extra or malformed answers',()=>{
  assert.equal(new Set(files).size,6)
  for(const file of files){
    const {text,expected}=mask(readFileSync(new URL('../'+file,import.meta.url),'utf8'))
    assert.equal(expected.length,5)
    assert.equal(text.match(/MISSING_/g).length,5)
    assert.equal(grade(expected,JSON.stringify(expected)),5)
    for(const bad of ['null','malformed','[]',JSON.stringify([...expected,0])]) assert.equal(grade(expected,bad),0)
  }
})
