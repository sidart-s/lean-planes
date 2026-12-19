import test from 'node:test'
import assert from 'node:assert/strict'
import {snapshot,control,telemetry} from '../scripts/dashboard.mjs'
import {sandbox,ticketsDir,candidates,redS1} from '../bench/m6/fixture.mjs'
import {cpSync,rmSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {factory} from '../scripts/factory.mjs'
import {execFileSync} from 'node:child_process'

function setup(t,kind='good'){
  const {root,repo,configPath,base}=sandbox(1)
  const git=(...args)=>execFileSync('git',args,{cwd:repo,stdio:'pipe'})
  git('switch','-q','--detach',base)
  cpSync(ticketsDir,join(repo,'tickets'),{recursive:true})
  git('add','tickets')
  git('-c','user.email=t@example.org','-c','user.name=t','commit','-qm','tickets')
  const home=join(root,'.lean-planes','factory')
  const f=factory(repo,home)
  t.after(()=>{f.close();rmSync(root,{recursive:true,force:true})})
  const writer=join(root,'writer.mjs')
  const green=candidates.find(c=>c.slice===1&&c.name===kind).files
  const proposal={red:redS1,green,usage:{usd:0.2,input:100,output:20}}
  writeFileSync(writer,'console.log('+JSON.stringify(JSON.stringify(proposal))+')')
  const job=f.start({writer,runner:configPath,protect:['tests/fixtures'],limits:{usd:1,input:1000,output:500,ms:60000,attempts:2}})
  const view=()=>snapshot(f).jobs[0]
  return {f,job,view,home,repo,root}
}
test('dashboard only controls the selected current job through M8',t=>{
  const {f,job,view}=setup(t)
  const initial=view()
  assert.equal(initial.id,job.id)
  for(const action of ['approve','step','publish','start']) assert.throws(()=>control(f,initial.id,action,initial.revision))
  assert.equal(f.get(job.id).status,'prepared')
  const act=action=>control(f,job.id,action,view().revision)
  act('pause')
  assert.throws(()=>control(f,job.id,'cancel',initial.revision))
  assert.equal(view().status,'paused')
  act('resume')
  assert.equal(view().status,'prepared')
  act('cancel')
  assert.equal(view().status,'cancelled')
})
import {DatabaseSync} from 'node:sqlite'
import {emptyRun,emptyBucket} from '../hooks/lib.ts'
test('export preserves known zeros and marks missing usage',()=>{
  const bucket={...emptyBucket(),requests:1,cacheRead:4}
  const r={...emptyRun(),steps:3,peakContext:450,models:{'claude-opus-5-5':bucket,'claude-sonnet-5-5':bucket,'claude-haiku-5-5':bucket}}
  const [a,b]=telemetry({runs:[r,{...r,steps:4,peakContext:0}]})
  assert.deepEqual([a.execution,a.judgment,a.exploration,a.context,a.cache],[1,1,1,450,12])
  assert.ok(a.usd>0)
  assert.deepEqual([b.usd,b.context,b.cache],[null,null,null])
})
for(const kind of ['good','superficial'])test('review package and recovery '+kind,t=>{
  const {f,job,view,home}=setup(t,kind)
  const {id}=job
  f.act(id,'step')
  const db=new DatabaseSync(join(home,'factory.db'))
  db.prepare("UPDATE jobs SET data=json_set(data,'$.status','verifying','$.pid',2147483646,'$.since',?) WHERE id=?").run(Date.now(),id)
  db.close()
  assert.equal(control(f,id,'recover',view().revision),'paused')
  assert.equal(control(f,id,'resume',view().revision),'written')
  const report=f.act(id,'step')
  const row=view()
  assert.equal(row.usd,0.2)
  assert.equal(row.status,kind==='good'?'review':'failed',JSON.stringify(report.grade??report.audit))
  assert.ok(row.checks.includes((kind==='good'?'PASS':'FAIL')+' heldout_passes'))
  assert.equal(row.package,join(report.dir,'review.json'))
  assert.ok(row.diff.some(line=>line.startsWith('+')))
  assert.deepEqual(f.get(id),JSON.parse(JSON.stringify(report)))
  writeFileSync(row.patch,'changed')
  assert.match(view().diff[0],/unavailable/)
})
import {fileURLToPath} from 'node:url'
import {spawnSync} from 'node:child_process'
test('PTY exit preserves a live checkpoint and cannot approve', {skip:!process.env.LEAN_DASH_BIN}, t=>{
  const {f,job,repo,root}=setup(t)
  const bridge=fileURLToPath(new URL('../scripts/dashboard.mjs',import.meta.url))
  const before=f.get(job.id)
  const invoke=keys=>{
    const result=spawnSync('sh',['-c',`{ sleep 0.6; printf '%s' "$KEYS"; sleep 0.6; printf q; } | script -qec 'stty cols 96 rows 32; "$LEAN_DASH_BIN" --bridge "$BRIDGE"' /dev/null`],
      {cwd:repo,env:{...process.env,HOME:root,BRIDGE:bridge,KEYS:keys},timeout:8000,encoding:'utf8'})
    assert.equal(result.status,0,result.stderr)
    assert.match(result.stdout,/T-001/)
  }
  invoke('x')
  assert.deepEqual(f.get(job.id),before)
  invoke('pY')
  assert.equal(f.get(job.id).status,'paused')
  invoke('rY')
  assert.equal(f.get(job.id).status,'prepared')
  f.act(job.id,'step')
  f.act(job.id,'step')
  const pending=f.get(job.id)
  assert.equal(pending.status,'review')
  invoke('aY')
  assert.deepEqual(f.get(job.id),pending)
})
