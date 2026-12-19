import test from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { sandbox, candidates, redS1, redS2 } from '../bench/m6/fixture.mjs'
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

test('missing external writer blocks dispatch without disclosing paths', t=>{
  const {run} = setup(t)
  const result = run()
  assert.equal(result.status,'blocked')
  assert.equal(result.reason,'missing writer')
})

test('one offline message produces one supervised review without ticket preparation', t=>{
  const {repo, home, writer, config, run} = setup(t)
  const proposal = {
    green:good,
    usage:{usd:0.2,input:100,output:20}
  }
  writeFileSync(writer, `import { readFileSync } from 'node:fs'
    const input=readFileSync(0,'utf8')
    if(/heldout|property-|budget.test|requireReview|runner|total is the sum/.test(input)) process.exit(1)
    console.log(${JSON.stringify(JSON.stringify(proposal))})`)
  const review = run()
  assert.equal(review.status,'review',JSON.stringify(review.grade ?? review.reason))
  assert.equal(review.ticket.id,'T-001')
  assert.equal(review.grade.level,'full')
  assert.ok(review.grade.checks.reproducer_red_before)
  assert.ok(review.grade.redEvidence.counts.fail)
  assert.ok(review.grade.checks.independent)
  assert.match(readFileSync(join(review.dir,'change.patch'),'utf8'),/sum \+ x/)
  const report=JSON.parse(readFileSync(join(review.dir,'review.json'),'utf8'))
  assert.equal(report.digest,review.digest)
  assert.equal(report.observation.prediction,'review')
  assert.equal(report.observation.binding.candidate,report.patchHash)
  assert.deepEqual(report.observation.grants,[])
  const replay = run()
  assert.equal(replay.id,review.id)
  assert.equal(replay.digest,review.digest)
  assert.equal(replay.total.usd,0.2)
  const settings=JSON.parse(readFileSync(config,'utf8'))
  settings.limits.usd=2
  writeFileSync(config,JSON.stringify(settings))
  assert.equal(run().reason,'request id conflict')
  const controller=factory(repo,home)
  try {
    for(const action of ['merge','publish','push'])
      assert.throws(()=>controller.act(review.id,action,review.digest),/unsupported transition/)
    const approve=verdict=>controller.act(review.id,'approve',review.digest,verdict)
    execFileSync('git',['switch','-q','--detach',review.head],{cwd:repo})
    assert.throws(approve,/stale inputs/)
    execFileSync('git',['switch','-q','--detach',review.base],{cwd:repo})
    const verdict={digest:review.digest,decision:'approve',
      citations:[{path:'src/budget.mjs',line:1,text:good['src/budget.mjs'].split('\n')[0]}]}
    assert.equal(approve().status,'review')
    assert.equal(approve({...verdict,digest:'0'.repeat(64)}).status,'review')
    assert.equal(approve({...verdict,citations:[{...verdict.citations[0],line:2}]}).status,'review')
    assert.equal(approve(verdict).status,'accepted')
  } finally { controller.close() }
  assert.equal(readFileSync(join(repo,'src/budget.mjs'),'utf8').replaceAll('\r',''),broken)
  assert.ok(!existsSync(join(repo,'tickets')))
})

test('visible-only fix leaves a failed review with independent evidence',t=>{
  const {writer,run}=setup(t)
  const green=candidates.find(c=>c.slice===1 && c.name==='superficial').files
  const proposal={green,usage:{usd:0,input:1,output:1}}
  writeFileSync(writer,'console.log('+JSON.stringify(JSON.stringify(proposal))+')')
  const job=run()
  assert.equal(job.status,'failed')
  const report=JSON.parse(readFileSync(join(job.dir,'review.json'),'utf8'))
  assert.equal(report.grade.checks.reproducer_passes,true)
  assert.equal(report.grade.checks.heldout_passes,false)
  assert.match(report.grade.rejection,/heldout-T-001/)
  assert.equal(report.digest,job.digest)
})

test('a reversed two-ticket message resumes only after integration and charges each writer once',t=>{
  const {repo,home,writer,config}=setup(t)
  const second='Flag over-limit budgets and reject negative entries'
  const settings=JSON.parse(readFileSync(config,'utf8'))
  const path='src/budget.mjs'
  settings.allowed.push('tests/exceeded.test.mjs')
  settings.intents[request.message].ticket='T-001'
  settings.intents[second]={ticket:'T-002',requires:[request.message],risk:'low',
    files:[path,'tests/exceeded.test.mjs'],red:redS2,
    expected:'Report when spending exceeds the limit',negative:'Reject negative entries'}
  writeFileSync(config,JSON.stringify(settings))
  const changes={'T-001':{[path]:good[path]+'\nexport function exceeded(){return false}\n'},
    'T-002':candidates.find(c=>c.slice===2 && c.name==='good').files}
  writeFileSync(writer,`import {readFileSync} from 'node:fs'
    const {ticket}=JSON.parse(readFileSync(0,'utf8'))
    const green=${JSON.stringify(changes)}[ticket.id]
    console.log(JSON.stringify({green,usage:{usd:0.2,input:100,output:20}}))`)
  const run=after=>submit(repo,home,config,{id:'chain',message:second+'\n'+request.message},after)
  const controller=factory(repo,home)
  try {
    let prior
    for(const id of ['T-001','T-002']){
      const job=run(prior)
      assert.equal(job.status,'review',JSON.stringify(job.grade??job.reason))
      assert.equal(job.ticket.id,id)
      assert.equal(run(prior).id,job.id)
      const verdict={digest:job.digest,decision:'approve',
        citations:[{path,line:1,text:changes[id][path].split('\n')[0]}]}
      assert.equal(controller.act(job.id,'approve',job.digest,verdict).status,'accepted')
      assert.equal(run(job.id).reason,'integration required')
      execFileSync('git',['switch','-q','--detach',job.head],{cwd:repo})
      prior=job.id
    }
    const done=run(prior)
    assert.equal(done.status,'complete')
    assert.deepEqual(done.completed,['T-001','T-002'])
    assert.equal(done.total.usd,0.4)
    assert.equal(done.total.attempts,2)
    assert.equal(controller.list().length,2)
  } finally {controller.close()}
})
