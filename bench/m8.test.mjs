import test from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'
import { cpSync, readFileSync, writeFileSync, rmSync, existsSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import { sandbox, candidates, redS1, redS2, ticketsDir } from './m6/fixture.mjs'
import { factory } from '../scripts/factory.mjs'

const usage = {usd:0.2,input:100,output:20}
const good = (slice=1,name='good') => ({
  red:slice===1?redS1:redS2,green:candidates.find(c=>c.slice===slice && c.name===name).files,usage
})
function setup(t) {
  const s = sandbox(1)

  const git = (...args)=>execFileSync('git',args,{cwd:s.repo,stdio:'pipe',encoding:'utf8'}).trim()
  git('switch','-q','--detach',s.base)
  cpSync(ticketsDir,join(s.repo,'tickets'),{recursive:true})
  function commit() {
    git('add','tickets')
    git('-c','user.email=t@example.org','-c','user.name=t','commit','-qm','tickets')
  }
  commit()
  const home = join(s.root,'supervisor')
  const writer = join(s.root,'adapter.mjs')
  const proposal = data => writeFileSync(writer,"console.log("+JSON.stringify(JSON.stringify(data))+")")
  proposal(good())
  const opts = {runner:s.configPath,writer,protect:['tests/fixtures'],limits:{usd:1,input:1000,output:500,ms:60000,attempts:2}}
  const f = factory(s.repo,home)
  t.after(()=>{ f.close(); rmSync(s.root,{recursive:true,force:true,maxRetries:3}) })
  const edit = (from,to) => {
    const p = join(s.repo,'tickets/T-001.md')
    writeFileSync(p,readFileSync(p,'utf8').replace(from,to))
    commit()
  }
  return {...s,opts,git,home,proposal,f,edit}
}

test('one slice, exact review, and dependency blocked until approved commit is integrated', t=>{
  const {f,opts,git,repo,proposal} = setup(t)
  const a = f.start(opts)
  assert.equal(a.ticket.id,'T-001')
  assert.equal(a.status,'prepared')
  assert.throws(()=>f.start(opts),/busy/)
  assert.equal(f.act(a.id,'step').status,'written')
  assert(!existsSync(join(repo,'src/budget.mjs')))
  const review = f.act(a.id,'step')
  assert.equal(review.status,'review',JSON.stringify(review.grade ?? review.audit))
  assert.equal(review.total.usd,0.2)
  assert.equal(review.grade.level,'full')
  assert(review.grade.checks.reproducer_red_before)
  assert(review.grade.review.length)
  assert.match(readFileSync(join(review.dir,'change.patch'),'utf8'),/createBudget/)
  assert.equal(JSON.parse(readFileSync(join(review.dir,'review.json'))).digest,review.digest)
  assert.throws(()=>f.act(a.id,'approve','wrong'))
  assert.throws(()=>f.act(a.id,'publish'))
  assert.equal(f.act(a.id,'approve',review.digest).status,'accepted')
  assert.equal(git('rev-parse','HEAD'),a.base)
  assert.throws(()=>f.start(opts),/integration/)
  git('switch','--detach',review.head)
  proposal(good(2))
  const b = f.start(opts)
  assert.equal(b.ticket.id,'T-002')
  assert.equal(f.act(b.id,'step').status,'written')
  assert.equal(f.act(b.id,'step').status,'review')
})
test('held-out failure never advances, cost rolls forward, retries are capped',t=>{
  const {f,opts,proposal} = setup(t)
  proposal(good(1,'superficial'))
  const a = f.start(opts)
  f.act(a.id,'step')
  const fail = f.act(a.id,'step')
  assert.equal(fail.status,'failed')
  assert.equal(fail.grade.checks.heldout_passes,false)
  assert.throws(()=>f.act(a.id,'approve',fail.digest))
  const b = f.start(opts)
  assert.equal(b.ticket.id,'T-001')
  f.act(b.id,'step')
  assert.equal(f.act(b.id,'step').total.usd,0.4)
  assert.throws(()=>f.start(opts),/budget/)
})
test('budget exhaustion, malformed usage and out-of-scope edits stop before verification',t=>{
  const {f,opts,proposal} = setup(t)
  const a = f.start({...opts,limits:{...opts.limits,usd:0.2}})
  assert.equal(f.act(a.id,'step').status,'exhausted')
  proposal({...good(),green:{'../escape':'bad'}})
  const b = f.start(opts)
  assert.equal(f.act(b.id,'step').status,'failed')
  assert(!existsSync(join(b.dir,'escape')))
})
test('unknown usage blocks future dispatch',t=>{
  const {f,opts,proposal} = setup(t)
  proposal({...good(),usage:null})
  const a = f.start(opts)
  const r = f.act(a.id,'step')
  assert.equal(r.total.usd,null)
  assert.equal(r.status,'failed')
  assert.throws(()=>f.start(opts),/budget/)
})
test('paused work holds the serial lease and cancellation cannot be resumed',t=>{
  const {f,opts,repo,home} = setup(t)
  const a = f.start(opts)
  assert.equal(f.act(a.id,'pause').status,'paused')
  assert.throws(()=>f.act(a.id,'step'))
  const second = factory(repo,home)
  try {
    assert.throws(()=>second.start(opts),/busy/)
    assert.equal(second.act(a.id,'resume').status,'prepared')
    assert.equal(second.act(a.id,'cancel').status,'cancelled')
    assert.throws(()=>f.act(a.id,'resume'))
    assert(f.get(a.id).audit.some(e=>e.status==='paused'))
  } finally {second.close()}
})
test('lost verifier recovers at a clean checkpoint without a second writer charge',t=>{
  const {f,opts,home} = setup(t)
  const a = f.start(opts)
  f.act(a.id,'step')
  interrupt(home,a.id,'verifying')
  assert.equal(f.act(a.id,'recover').status,'paused')
  assert.equal(f.act(a.id,'resume').status,'written')
  const r = f.act(a.id,'step')
  assert.equal(r.status,'review')
  assert.equal(r.total.usd,usage.usd)
})
function interrupt(home,id,status,pid=2147483646) {
  const db = new DatabaseSync(join(home,'factory.db'))
  db.prepare("UPDATE jobs SET data=json_set(data,'$.status',?,'$.pid',?,'$.since',?) WHERE id=?").run(status,pid,Date.now(),id)
  db.close()
}
test('writer interruption fails closed with unknown cost',t=>{
  const {f,opts,home} = setup(t)
  const a = f.start(opts)
  interrupt(home,a.id,'writing')
  const r = f.act(a.id,'recover')
  assert.equal(r.status,'failed')
  assert.equal(r.total.usd,null)
})
test('stale candidate and changed runner cannot be approved',t=>{
  const {f,opts} = setup(t)
  const a = f.start(opts)
  f.act(a.id,'step')
  const r = f.act(a.id,'step')
  writeFileSync(join(r.tree,'src/budget.mjs'),'changed')
  assert.throws(()=>f.act(a.id,'approve',r.digest))
  f.act(a.id,'cancel')
  const b = f.start(opts)
  writeFileSync(opts.runner,'{}')
  assert.equal(f.act(b.id,'step').status,'failed')
})
test('risk, unsafe paths, missing coverage and cycles require a handoff',t=>{
  const {f,opts,edit} = setup(t)
  assert.throws(()=>f.start({...opts,protect:[]}))
  assert.throws(()=>f.start({...opts,limits:{...opts.limits,ms:NaN}}))
  edit('Risk: low','Risk: high')
  assert.throws(()=>f.start(opts),/human/)
  edit('Risk: high','Risk: low')
  edit('src/budget.mjs','src/auth.mjs')
  assert.throws(()=>f.start(opts),/human/)
  edit('src/auth.mjs','src/budget.mjs')
  edit(', heldout-T-001, property-T-001','')
  assert.throws(()=>f.start(opts),/coverage/)
  edit('Depends on: none','Depends on: T-002')
  assert.throws(()=>f.start(opts),/graph/)
})


test('a ticket cannot substitute another slice checks or omit configured properties',t=>{
  const {f,opts,edit}=setup(t)
  edit('heldout-T-001, property-T-001','heldout-T-002, property-T-002')
  assert.throws(()=>f.start(opts),/coverage/)
  edit('heldout-T-002, property-T-002','heldout-T-001')
  assert.throws(()=>f.start(opts),/coverage/)
})
test('nonexistent fixture paths, dirty trees and out-of-order selection do not dispatch',t=>{
  const {f,opts,repo}=setup(t)
  assert.throws(()=>f.start({...opts,ticket:'T-002'}),/ready/)
  assert.throws(()=>f.start({...opts,protect:['missing']}),/protected/)
  writeFileSync(join(repo,'scratch.txt'),'dirty')
  assert.throws(()=>f.start(opts),/clean/)
  assert.equal(f.list().length,0)
})
test('tampering with the review report or patch invalidates exact approval',t=>{
  const {f,opts}=setup(t)
  const a=f.start(opts)
  f.act(a.id,'step')
  const r=f.act(a.id,'step')
  for (const file of ['review.json','change.patch']) {
    const path=join(r.dir,file)
    const content=readFileSync(path)
    writeFileSync(path,'{}')
    assert.throws(()=>f.act(a.id,'approve',r.digest))
    writeFileSync(path,content)
  }
  assert.equal(f.act(a.id,'approve',r.digest).status,'accepted')
})
test('a linked worktree cannot bypass the repository spend cap',t=>{
  const {f,opts,git,home,root}=setup(t)
  const a=f.start({...opts,limits:{...opts.limits,attempts:1}})
  f.act(a.id,'step')
  f.act(a.id,'cancel')
  const dir=join(root,'alias')
  git('worktree','add','--detach','-q',dir,'HEAD')
  const other=factory(dir,home)
  try {
    assert.throws(()=>other.start({...opts,limits:{...opts.limits,attempts:1}}),/budget/)
  } finally { other.close() }
})
test('adapter changes invalidate a prepared slice and held-out edits invalidate review',t=>{
  const {f,opts,proposal,heldoutDir}=setup(t)
  const a=f.start(opts)
  proposal(good(1,'superficial'))
  assert.equal(f.act(a.id,'step').status,'failed')
  proposal(good())
  const b=f.start(opts)
  f.act(b.id,'step')
  const r=f.act(b.id,'step')
  writeFileSync(join(heldoutDir,'t001.heldout.mjs'),'changed')
  assert.throws(()=>f.act(b.id,'approve',r.digest))
})
test('untrusted output, negative usage and invalid budgets cannot generate a pass',t=>{
  const {f,opts,proposal}=setup(t)
  assert.throws(()=>f.start({...opts,protect:['../escape']}))
  assert.throws(()=>f.start({...opts,limits:{...opts.limits,attempts:0}}))
  proposal({...good(),usage:{...usage,input:-1}})
  const a=f.start(opts)
  const r=f.act(a.id,'step')
  assert.equal(r.total.input,null)
  assert.equal(r.status,'failed')
})

test('CLI persists a job across invocations, rejects in-tree settings and cannot merge',t=>{
  const {repo,root,opts,git}=setup(t)
  const script=join(import.meta.dirname,'../scripts/factory.mjs')
  const command=(...args)=>JSON.parse(execFileSync(process.execPath,[script,...args],{
    cwd:repo,encoding:'utf8',stdio:'pipe',env:{...process.env,HOME:root,USERPROFILE:root}
  }))
  const settings=join(root,'local.json')
  writeFileSync(settings,JSON.stringify(opts))
  const prior=git('rev-parse','HEAD')
  assert.throws(()=>command('start','package.json'))
  const a=command('start',settings)
  assert.equal(command('list')[0].id,a.id)
  assert.equal(command('pause',a.id).status,'paused')
  assert.equal(command('resume',a.id).status,'prepared')
  assert.equal(command('step',a.id).status,'written')
  const review=command('step',a.id)
  assert.equal(review.status,'review')
  assert.throws(()=>command('merge',a.id,review.digest))
  assert.equal(command('status',a.id).status,'review')
  assert.equal(command('approve',a.id,review.digest).status,'accepted')
  assert.equal(git('rev-parse','HEAD'),prior)
})
test('time and token ceilings stop the job without a verified result',t=>{
  const {f,opts}=setup(t)
  const timed=f.start({...opts,limits:{...opts.limits,ms:1}})
  assert.equal(timed.status,'exhausted')
  const a=f.start({...opts,limits:{...opts.limits,output:usage.output}})
  assert.equal(f.act(a.id,'step').status,'exhausted')
  assert.equal(f.get(a.id).grade,undefined)
})
test('queued cancellation overrides pause and only a dead verifier can be recovered',t=>{
  const {f,home,opts}=setup(t)
  const a=f.start(opts)
  interrupt(home,a.id,'verifying',process.pid)
  assert.throws(()=>f.act(a.id,'recover'),/running/)
  assert.equal(f.act(a.id,'cancel').pending,'cancel')
  assert.equal(f.act(a.id,'pause').pending,'cancel')
  interrupt(home,a.id,'verifying')
  assert.equal(f.act(a.id,'recover').status,'cancelled')
})

for(const boundary of ['control','after-preparing','before-prepared','before-written',
  'before-review','before-accepted','after-accepted']){
  test('native journal restart '+boundary,{skip:process.env.LEAN_M16_REQUIRED!=='1'},t=>{
    const {repo,home,opts,f}=setup(t)
    let state
    if(boundary==='control') state=f.start(opts)
    else {
      const child=spawnSync(process.execPath,[fileURLToPath(new URL('./m16-crash.mjs',import.meta.url)),
        repo,home,boundary,JSON.stringify(opts)],{timeout:90000,encoding:'utf8'})
      assert.equal(child.status,86,child.stderr)
      state=f.get(f.list()[0].id)
    }
    const act=action=>state=f.act(state.id,action,state.digest)
    if(['preparing','writing','verifying'].includes(state.status)){
      act('recover')
      if(boundary==='before-written'){
        assert.equal(state.status,'failed')
        assert.equal(state.total.usd,null)
        assert.equal(state.journal.at(-1).interrupted,true)
        assert.throws(()=>f.start(opts),/budget/)
        return
      }
      assert.equal(state.status,'paused')
      act('resume')
    }
    if(state.status==='prepared') act('step')
    if(state.status==='written') act('step')
    if(state.status==='review') act('approve')
    assert.equal(state.status,'accepted')
    assert.equal(state.total.attempts,1)
    for(const k of ['input','output','usd']) assert.equal(state.total[k],usage[k])
    assert.equal(state.journal.filter(a=>a.phase==='writing').length,1)
    assert.equal(state.journal.filter(a=>a.result.status==='accepted').length,1)
    assert.equal(state.audit.filter(a=>a.status==='accepted').length,1)
    assert.equal(new Set(state.journal.map(a=>a.id)).size,state.journal.length)
    assert.throws(()=>act('approve'),/closed/)
  })
}
