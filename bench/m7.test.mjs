import test from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, renameSync, symlinkSync, readdirSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'
import { indexRepo, query } from '../scripts/m7/graph.mjs'
import { remember, recall } from '../scripts/m7/memory.mjs'

function fixture(t) {
  const dir = mkdtempSync(join(tmpdir(), 'lean m7-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const root = join(dir, 'repo')
  mkdirSync(root)
  const git = (...args) => execFileSync('git', args, { cwd:root, encoding:'utf8', stdio:'pipe' }).trim()
  function put(f, text) {
    mkdirSync(dirname(join(root,f)), {recursive:true})
    writeFileSync(join(root,f),text)
  }
  git('init','-q','-b','main')
  put('src/lib.mjs','export function sum(a,b){return a+b}\n')
  put('src/api.mjs',"import {sum as add} from './lib.mjs'\nexport const calc = x => add(x,1)")
  put('tests/api.test.mjs',"import * as api from '../src/api.mjs'\napi.calc(2)")
  put('src/other.js','// sum()\nexport const sum2 = 1')
  put('SPEC.md','Budget: a limit\nD1: cents only\n')
  put('.gitignore','ignored.js\n')
  git('add','.')
  git('-c','user.name=t','-c','user.email=t@example.org','commit','-qm','base')
  return {root,put,git,config:join(dir,'runner.json')}
}

test('graph follows aliases, callers, namespace and transitive tests with line references', t => {
  const {root} = fixture(t)
  const g = indexRepo(root)
  const r = query(g,'sum')
  assert.equal(r.mode,'graph')
  for (const [kind,file,line] of [['definition','src/lib.mjs',1],['import','src/api.mjs',1],['call','src/api.mjs',2],['test','tests/api.test.mjs',1]])
    assert(r.hits.some(h => h.kind === kind && h.file === file && h.line === line))
  assert(!r.hits.some(h => h.file === 'src/other.js'))
  assert(query(g,'calc').hits.some(h => h.kind === 'call' && h.line === 2))
  assert(query(g,'sum',{search:true}).hits.some(h => h.file === 'src/other.js'))
  assert(query(g,'sum',{limit:1}).truncated)
  assert.throws(() => query(g,'sum',{limit:-1}))
  assert.throws(() => query(g,'a.*'))
})
test('cycles, barrel aliases, dynamic imports, ambiguous names and parse failures are conservative', t => {
  const {root,put} = fixture(t)
  put('src/barrel.mjs',"export {sum as total} from './lib.mjs'\nimport './api.mjs'")
  put('src/api.mjs',"import {total} from './barrel.mjs'\nexport const calc = () => total()")
  assert(query(indexRepo(root),'sum').hits.some(h => h.file === 'tests/api.test.mjs'))
  for (const text of ['import(name); sum()', 'export function sum(){}', 'const = sum(', "import './missing.mjs'; sum()"]) {
    put('broken.js',text)
    const result = query(indexRepo(root),'sum')
    assert.equal(result.mode,'fallback')
    assert(result.hits.some(h => h.file === 'broken.js'))
  }
})
test('excludes ignored, generated, sensitive and binary files, never prints source', t => {
  const {root,put} = fixture(t)
  for (const f of ['ignored.js','dist/x.js','node_modules/x.js','a.min.js','secrets/x.js','.env.js','credentials.js'])
    put(f,'sum("sentinel")')
  put('binary.js','sum\0')
  put('gen.js','// @generated\nsum()')
  const g = indexRepo(root)
  assert.deepEqual([...g.files.keys()].sort(),['src/api.mjs','src/lib.mjs','src/other.js','tests/api.test.mjs'])
  assert(!JSON.stringify(query(g,'sum')).includes('return a+b'))
})
const term = {kind:'term', key:'budget', scope:'SPEC.md', line:1, verified:true}
test('memory checks exact source, revision, branch, scope and worktree edits', t => {
  const {root,git,put} = fixture(t)
  remember(root,term)
  assert.equal(recall(root,term).value,'Budget: a limit')
  assert.equal(recall(root,{...term,scope:'src/api.mjs'}),null)
  git('switch','-qc','other')
  assert.equal(recall(root,term),null)
  git('switch','-q','main')
  remember(root,term)
  put('SPEC.md','Budget: changed\n')
  assert.equal(recall(root,term),null)
  remember(root,term)
  renameSync(join(root,'SPEC.md'),join(root,'moved.md'))
  assert.equal(recall(root,term),null)
  git('restore','SPEC.md')
  remember(root,term)
  git('-c','user.name=t','-c','user.email=t@example.org','commit','--allow-empty','-qm','revision')
  assert.equal(recall(root,term),null)
})
test('memory refuses unverified, secret, ignored, generated and unsafe evidence', t => {
  const {root,put} = fixture(t)
  const decision = {...term,kind:'decision',line:2}
  remember(root,decision)
  assert.equal(recall(root,decision).value,'D1: cents only')
  for (const scope of ['.env','dist/a.js','ignored.js','secret.json','credentials.js','src/a.js'])
    put(scope,'API_KEY=never-store')
  for (const change of [{verified:false},{line:99},{key:'../x'},...['../outside','.env','dist/a.js','ignored.js','secret.json','credentials.js','src/a.js'].map(scope=>({scope}))])
    assert.throws(() => remember(root,{...term,...change}))
})
test('commands require a passing visible trusted check and expire on edits or configuration changes', t => {
  const {root,put,config} = fixture(t)
  const item = {kind:'command',key:'check',scope:'src/lib.mjs',config}
  const set = code => writeFileSync(config, JSON.stringify({version:1,checks:{check:{argv:[process.execPath,'-e',code]}}}))
  set('process.exit(1)')
  assert.throws(() => remember(root,item))
  set('process.exit(0)')
  remember(root,item)
  assert.equal(recall(root,item).value,'check')
  put('src/other.js','changed')
  assert.equal(recall(root,item),null)
  remember(root,item)
  set('process.exit(2)')
  assert.equal(recall(root,item),null)
})

test('stale index cannot serve line numbers after source edits or branch changes', t => {
  const {root,put,git} = fixture(t)
  const g = indexRepo(root)
  git('switch','-qc','same-head')
  assert.throws(()=>query(g,'sum'),/stale/i)
  const again = indexRepo(root)
  put('src/lib.mjs','export const other = 1')
  assert.throws(()=>query(again,'sum'),/stale/i)
})
test('default exports, export stars and static require retain related tests', t => {
  const {root,put} = fixture(t)
  put('src/default.js','export default function calculate() {}')
  put('src/index.js',"export * from './lib.mjs'")
  put('tests/default.spec.js',"import f from '../src/default.js'\nf()")
  put('tests/star.test.js',"const lib = require('../src/index.js'); lib.sum()")
  const g = indexRepo(root)
  assert(query(g,'calculate').hits.some(h=>h.kind==='call' && h.file==='tests/default.spec.js'))
  assert(query(g,'sum').hits.some(h=>h.kind==='test' && h.file==='tests/star.test.js'))
})
test('a passing command which edits inputs cannot verify its own changes', t => {
  const {root,config} = fixture(t)
  writeFileSync(config,JSON.stringify({version:1,checks:{edit:{argv:[process.execPath,'-e',"require('fs').writeFileSync('SPEC.md','changed')"]}}}))
  const item = {kind:'command',key:'edit',scope:'SPEC.md',config}
  assert.throws(()=>remember(root,item),/changed/)
  assert.equal(recall(root,item),null)
})
test('source confirmation cannot expose a private key body or cache plaintext', t => {
  const {root,put,git} = fixture(t)
  put('notes.md','-----BEGIN PRIVATE KEY-----\nshortvalue\n-----END PRIVATE KEY-----')
  assert.throws(()=>remember(root,{...term,scope:'notes.md',line:2}))
  remember(root,term)
  const file = readdirSync(join(root,'.git')).find(f=>f.startsWith('lean-m7-'))
  assert(!readFileSync(join(root,'.git',file),'utf8').includes('Budget:'))
  put('.git/'+file,'invalid')
  assert.equal(recall(root,term),null)
})


test('CLI tests that launch a Node script are related even without imports', t => {
  const {root,put} = fixture(t)
  put('tests/cli.test.js',"import { spawnSync } from 'node:child_process'; spawnSync('node',['src/lib.mjs'])")
  assert(query(indexRepo(root),'sum').hits.some(h=>h.file==='tests/cli.test.js' && h.kind==='test'))
})

test('failed reverification withdraws an earlier command result even when inputs match', t => {
  const {root,config} = fixture(t)
  const marker = join(dirname(config),'marker')
  writeFileSync(marker,'ok')
  writeFileSync(config,JSON.stringify({version:1,checks:{check:{argv:[process.execPath,'-e',"process.exit(require('fs').existsSync(process.argv[1])?0:1)",marker]}}}))
  const item = {kind:'command',key:'check',scope:'src/lib.mjs',config}
  remember(root,item)
  rmSync(marker)
  assert.throws(()=>remember(root,item))
  assert.equal(recall(root,item),null)
})
test('namespace calls through renamed re-exports and Unicode paths keep their evidence', t => {
  const {root,put} = fixture(t)
  put('src/é.js',"export {sum as total} from './lib.mjs'")
  put('tests/total.test.js',"import * as api from '../src/é.js'; api.total(1,2)")
  assert(query(indexRepo(root),'sum').hits.some(h=>h.file==='tests/total.test.js' && h.kind==='call'))
})
test('a term cannot be read from a symlink or a directory junction', t => {
  const {root} = fixture(t)
  const outer = join(dirname(root),'external')
  mkdirSync(outer)
  writeFileSync(join(outer,'outside.md'),'definition')
  try { symlinkSync(outer,join(root,'linked'),'junction') }
  catch (err) {
    if (err.code === 'EPERM') return t.skip('Host disallows directory links')
    throw err
  }
  assert.throws(()=>remember(root,{...term,scope:'linked/outside.md'}))
})
