import test from 'node:test'
import assert from 'node:assert/strict'
import { manifest } from '../scripts/snapshot.mjs'

const files=['src/a.mjs','tests/a.test.mjs']
const protect=['tests/fixtures']
test('trusted input manifest snapshots only exact files',()=>{
  const extra=['lib/b.mjs']
  const saved=manifest(extra,files,protect)
  extra.pop()
  assert.deepEqual(saved,[...files,'lib/b.mjs'])
})
for(const path of ['../sibling','/etc/passwd','tests/fixtures/x','tests/fixtures',
  '.git/config','src/.env','src/../a','src/*','src/a\\b','secrets/key','src/token.pem'])
  test('reject '+path,()=>assert.throws(()=>manifest([path],files,protect)))
test('invalid profile cannot silently disable isolation',()=>{
  for(const value of [false,null,'linux',{}]) assert.throws(()=>manifest(value,files,protect))
})
