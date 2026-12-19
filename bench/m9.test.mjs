import test from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync,execFileSync } from 'node:child_process'
import { mkdtempSync,writeFileSync,renameSync,rmSync,readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { sample,telemetry } from './m9/fixtures.ts'
import { indexRepo,query } from '../scripts/m7/graph.mjs'
import { reportData } from '../hooks/lib.ts'
import { searchBatch,searchRepo,summary,executable,frame } from '../scripts/m9/index.mjs'

const required=process.env.LEAN_M9_REQUIRED==='1'
function pair(fn,input) {
  const js=fn(input,{native:false}),auto=fn(input)
  assert.equal(js.engine,'js')
  if(required) assert.equal(auto.engine,'rust',auto.reason)
  assert.deepEqual(auto.value,js.value)
  return auto.value
}
test('v1 handles edit, rename, branch-only change, CRLF, unicode, repeated words, dollar and truncation',()=>{
  const result=pair(searchBatch,sample)
  assert.equal(result[0][0].truncated,true)
  assert.equal(result[0][0].hits[0].kind,'test')
  assert.deepEqual(result[0][1].hits.map(h=>h.line),[3,1])
  // M7 query() matches sum inside ésumé because é is not an ASCII word character.
  assert.deepEqual(result[1][0].hits.map(h=>h.file),['renamed.test.js','🚀.js'])
  assert.deepEqual(result[1][0].warnings,['skipped sources'])
  assert.deepEqual(result[2][0].warnings,[])
  assert.deepEqual(result[2][2].hits,[])
})
test('reject invalid protocol, duplicate paths, invalid limits and stale replay chains before dispatch',()=>{
  for(const bad of [{version:2},{op:'execute'},{limit:0},{limit:101},{symbols:['a.*']},{symbols:[]},
    {frames:[]},{frames:[sample.frames[1]]},{frames:[{...sample.frames[0],changes:[['../x','text']]}]},
    {frames:[{...sample.frames[0],changes:[['x.js','a'],['x.js',null]]}]}])
    assert.throws(()=>searchBatch({...sample,...bad}))
})
test('M7 inventory and stale evidence remain authoritative across Git changes',t=>{
  const dir=mkdtempSync(join(tmpdir(),'m9-'))
  t.after(()=>rmSync(dir,{recursive:true,force:true}))
  const git=(...args)=>execFileSync('git',args,{cwd:dir,stdio:'pipe'})
  git('init','-qb','main')
  const put=(f,v)=>writeFileSync(join(dir,f),v)
  put('src.js','sum()');put('.env.js','sum');put('x.min.js','sum');put('.gitignore','skip.js');put('skip.js','sum')
  git('add','.');git('-c','user.name=t','-c','user.email=t@e.invalid','commit','-qm','base')
  assert.deepEqual(searchRepo(dir,['sum'],{limit:1}).value[0],query(indexRepo(dir,{search:true}),'sum',{limit:1}))
  assert.throws(()=>searchRepo(dir,['sum'],{limit:0}))
  let before=null
  const frames=[],expected=[]
  for(const edit of [()=>{},()=>put('src.js','newName()'),()=>renameSync(join(dir,'src.js'),join(dir,'renamed.test.js')),()=>git('switch','-qc','topic'),()=>rmSync(join(dir,'renamed.test.js'))]) {
    edit()
    if(before) assert.throws(()=>query(before,'sum'),/Stale/)
    const g=indexRepo(dir,{search:true})
    frames.push(frame(before,g))
    const symbols=['sum','newName']
    expected.push(symbols.map(s=>query(g,s)))
    assert.deepEqual(searchRepo(dir,symbols).value,expected.at(-1))
    before=g
  }
  assert.deepEqual(pair(searchBatch,{...sample,limit:24,symbols:['sum','newName'],frames}),expected)
  assert.equal(frames[3].changes.length,0)
})
test('M1 parity preserves retries, conflicting grades, local merges, missing usage and zero costs',()=>{
  const data=telemetry(24)
  function check(input){
    const result=pair(summary,input)
    assert.deepEqual(result,reportData(input.runs,input.grades,new Set(input.merged),input.currentRepo).summary)
    return result
  }
  check({...data,runs:[]})
  check(data)
  data.grades.push({...data.grades[1],pass:false})
  Object.assign(data.runs[1],{engineCostUsd:null,missingAgentUsage:true,advisorCalls:1,unknownWriteTokens:3})
  data.runs[5].models={unpriced:Object.values(data.runs[5].models)[0]}
  data.runs[2].steps=0
  assert(check(data).every(x=>x.estimate===null && x.costPerPassed===null))
  check({...data,grades:[],merged:[]})
})
test('missing, corrupt and mismatched packages fall back without executing an untrusted path',t=>{
  const dir=mkdtempSync(join(tmpdir(),'m9-missing-'))
  t.after(()=>rmSync(dir,{recursive:true,force:true}))
  for(const manifest of [null,'{','{"version":2}','{"version":1,"sha256":"bad"}']){
    if(manifest) writeFileSync(join(dir,'manifest.json'),manifest)
    const r=searchBatch(sample,{packageDir:dir})
    assert.equal(r.engine,'js')
    assert.deepEqual(r.value,searchBatch(sample,{native:false}).value)
  }
})
test('packaged executable refuses unknown versions and stale deltas without partial output',{skip:!required},()=>{
  for(const input of ['{}','{',JSON.stringify({...sample,version:3}),JSON.stringify({...sample,frames:sample.frames.slice(1)})]) {
    const r=spawnSync(executable(),[],{input,encoding:'utf8'})
    assert.equal(r.status,2)
    assert.equal(r.stdout,'')
  }
})
