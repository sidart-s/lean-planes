import test from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { sandbox, candidates, redS1 } from '../bench/m6/fixture.mjs'
import { submit } from '../scripts/message.mjs'
import { factory } from '../scripts/factory.mjs'

const request = {id:'demo', message:'Record entries against a budget and read the total'}
const good=candidates.find(c=>c.slice===1 && c.name==='good').files
const broken=good['src/budget.mjs'].replace('sum + x','sum - x')

function setup(t) {
  const {root, repo, base, configPath} = sandbox(1)
  t.after(() => rmSync(root, {recursive:true, force:true, maxRetries:3}))
  execFileSync('git', ['switch','-q','--detach',base], {cwd:repo})
  mkdirSync(join(repo,'src'),{recursive:true})
  writeFileSync(join(repo,'src/budget.mjs'),broken)
  execFileSync('git',['add','src/budget.mjs'],{cwd:repo})
  execFileSync('git',['-c','user.name=t','-c','user.email=t@example.com','commit','-qm','seed subtraction bug'],{cwd:repo})
  const home = join(root,'supervisor')
  const config = join(root,'message.json')
  const writer = join(root,'adapter.mjs')
  const files = ['src/budget.mjs','tests/budget.test.mjs']
  const options = {
    runner:configPath, writer, protect:['tests/fixtures'], allowed:files,
    limits:{usd:1,input:1000,output:500,ms:60000,attempts:2},
    intents:{[request.message]:{files, expected:'Adding 500 and 250 yields 750',
      negative:'Reject fractional entries without changing the total', risk:'low',red:redS1,requireReview:true}}
  }
  writeFileSync(config, JSON.stringify(options))
  return {repo, home, writer, config, run:()=>submit(repo,home,config,request)}
}
import {observe,current} from '../scripts/acceptance.mjs'
import {createHash} from 'node:crypto'
const hash=x=>createHash('sha256').update(x).digest('hex')
test('mandatory reviewer always defers even with clean checks',()=>{
  const files=['src/a.js']
  const checks=Object.fromEntries('verification_complete reproducer_red_before reproducer_passes suite_passes heldout_passes tests_not_weakened fixtures_untouched test_touched size_ok'.split(' ').map(k=>[k,true]))
  const r={request:{id:'x',slices:[{ticket:'T',files,risk:'low',design:{requireReview:true}}]},
    ticket:{id:'T'},base:'b',head:'h',patchHash:'p',runnerBinding:'r',outcome:'review',
    grade:{pass:true,level:'full',checks,review:[]},limits:{input:10,output:10,usd:10,ms:10,attempts:2},
    total:{input:1,output:1,usd:1,ms:1,attempts:1}}
  const candidate=observe(r,files,hash)
  assert.equal(candidate.prediction,'review')
  const old=observe(r,files,hash,'local','local-v1')
  assert.equal(old.prediction,'eligible')
  assert.ok(current(old,observe(r,files,hash,'local','local-v1')))
  assert.ok(!current(old,candidate))
  assert.ok(!current(old,observe({...r,head:'edited'},files,hash,'local','local-v1')))
  assert.throws(()=>observe(r,files,hash,'local','unknown'))
})

for(const c of candidates.filter(c=>c.slice===1)) test('serial observation and rollback: '+c.name,t=>{
  const {writer,repo,config,home,run}=setup(t)
  writeFileSync(writer,'console.log('+JSON.stringify(JSON.stringify({green:c.files,usage:{usd:0.2,input:100,output:20}}))+')')
  const job=run()
  const report=JSON.parse(readFileSync(join(job.dir,'review.json')))
  const valid=c.expect==='pass'
  assert.equal(job.grade.pass,valid)
  assert.equal(report.observation.prediction,valid?'review':'blocked')
  assert.deepEqual(report.observation.grants,[])
  assert.equal(job.status,valid?'review':'failed')
  const settings=JSON.parse(readFileSync(config))
  settings.acceptanceMode='supervised'
  writeFileSync(config,JSON.stringify(settings))
  const pending=run()
  assert.deepEqual(pending.journal,job.journal)
  assert.equal(pending.digest,job.digest)
  assert.deepEqual(pending.total,job.total)
  assert.equal(report.observation.binding.version,'local-v2')
  assert.equal(pending.status,job.status)
  if(!valid)return
  const f=factory(repo,home)
  try {
    assert.equal(f.act(job.id,'approve',job.digest).status,'review')
    const verdict={digest:job.digest,decision:'approve',citations:[{path:'src/budget.mjs',line:1,text:good['src/budget.mjs'].split('\n')[0]}]}
    assert.equal(f.act(job.id,'approve',job.digest,verdict).status,'accepted')
  } finally {f.close()}
})
test('supervised mode omits predictions on fresh jobs and still requires review',t=>{
  const {config,writer,run}=setup(t)
  writeFileSync(writer,'console.log('+JSON.stringify(JSON.stringify({green:good,usage:{usd:0.2,input:100,output:20}}))+')')
  const settings=JSON.parse(readFileSync(config))
  settings.acceptanceMode='auto'
  writeFileSync(config,JSON.stringify(settings))
  assert.equal(run().status,'blocked')
  settings.acceptanceMode='supervised'
  writeFileSync(config,JSON.stringify(settings))
  const job=run()
  assert.equal(job.status,'review')
  assert.equal(JSON.parse(readFileSync(join(job.dir,'review.json'))).observation,undefined)
})
