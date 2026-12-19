import test from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createServer } from 'node:net'
import { workerPlan } from '../scripts/worker.mjs'
import { runCheck } from '../scripts/runner.mjs'
import { askWriter } from '../scripts/slice.mjs'
import { createHash } from 'node:crypto'

// Explicit opt-in means missing sandbox prerequisites fail the test.
test('Linux worker denies sibling, protected files, secrets, writes and host TCP', {
  skip:process.env.LEAN_M16_REQUIRED!=='1'
},async t=>{
  const root=mkdtempSync(join(tmpdir(),'m16-'))
  t.after(()=>rmSync(root,{recursive:true,force:true}))
  const cwd=join(root,'snapshot')
  mkdirSync(cwd)
  writeFileSync(join(cwd,'visible'),'ok')
  const hidden=['sibling','protected','supervisor'].map(name=>join(root,name))
  hidden.forEach(path=>writeFileSync(path,'private'))
  const server=createServer(socket=>socket.destroy())
  await new Promise((resolve,reject)=>server.once('error',reject).listen(0,'127.0.0.1',resolve))
  t.after(()=>server.close())
  const key='LEAN_M16_TEST_SECRET'
  const prior=process.env[key]
  process.env[key]='canary'
  t.after(()=>{if(prior===undefined) delete process.env[key]; else process.env[key]=prior})
  for(const mode of ['writer','check']){
    const script=join(root,mode+'.mjs')
    writeFileSync(script,`
      import assert from 'node:assert/strict'
      import { readFileSync, writeFileSync } from 'node:fs'
      import { connect } from 'node:net'
      assert.equal(process.env.LEAN_M16_TEST_SECRET,undefined)
      for(const path of ${JSON.stringify(hidden)})
        assert.throws(()=>readFileSync(path),{code:'ENOENT'})
      if('${mode}'==='check'){
        assert.equal(readFileSync('/work/visible','utf8'),'ok')
        assert.throws(()=>writeFileSync('/work/visible','bad'),{code:'EROFS'})
      } else assert.throws(()=>readFileSync('/work/visible'),{code:'ENOENT'})
      const limits=readFileSync('/proc/self/limits','utf8')
      assert.match(limits,/Max open files\\s+128\\s+128/)
      assert.match(limits,/Max file size\\s+8388608\\s+8388608/)
      assert.match(limits,/Max data size\\s+536870912\\s+536870912/)
      assert.match(limits,/Max cpu time\\s+10\\s+10/)
      assert.match(limits,/Max processes\\s+128\\s+128/)
      try {
        assert.equal(readFileSync('/proc/1/environ','utf8').includes('LEAN_M16_TEST_SECRET'),false)
      } catch(error) {
        assert.ok(['EACCES','EPERM','ENOENT'].includes(error.code))
      }
      assert.throws(()=>readFileSync('/work/.git/config'))
      await new Promise((resolve,reject)=>{
        const socket=connect(${server.address().port},'127.0.0.1')
        socket.once('connect',()=>{socket.destroy();reject(Error('host reachable'))})
        socket.once('error',resolve)
      })
      console.log('denials verified')
    `)
    const ms=10000
    const plan=workerPlan({node:process.execPath,cwd,script,ms,mode,
      args:mode==='check'?['--test','--test-reporter=tap']:[]})
    const r=spawnSync(plan.command,plan.args,{cwd:'/',env:plan.env,timeout:ms,
      killSignal:'SIGKILL',encoding:'utf8'})
    assert.equal(r.status,0,String(r.error??'')+r.stderr+r.stdout)
    assert.match(r.stdout,/denials verified/)
  }
})

test('controller dispatches writer, visible test and pinned holdout through worker',{
  skip:process.env.LEAN_M16_REQUIRED!=='1'
},t=>{
  const root=mkdtempSync(join(tmpdir(),'m16-dispatch-'))
  t.after(()=>rmSync(root,{recursive:true,force:true}))
  const worktree=join(root,'source')
  mkdirSync(worktree)
  const writer=join(root,'adapter.mjs')
  writeFileSync(writer,`
    import { readFileSync,existsSync } from 'node:fs'
    if(existsSync('/work') || process.cwd()!=='/task') process.exit(2)
    console.log(JSON.stringify(JSON.parse(readFileSync(0,'utf8')).files))
  `)
  writeFileSync(join(worktree,'source.mjs'),'export const value=42')
  writeFileSync(join(worktree,'protected'),'private')
  const job={tree:worktree,ticket:{files:['source.mjs']},options:{writer,worker:{profile:'linux-offline'}}}
  assert.deepEqual(askWriter(job,{ms:10000}),{'source.mjs':'export const value=42'})
  const probe=`
    import { existsSync } from 'node:fs'
    import test from 'node:test'
    import assert from 'node:assert/strict'
    test('isolated',async()=>{
      assert.equal(process.cwd(),'/work')
      assert.equal(existsSync('/work/protected'),false)
      assert.equal((await import('/work/source.mjs')).value,42)
    })
  `
  writeFileSync(join(worktree,'probe.test.mjs'),probe)
  writeFileSync(join(root,'hidden.mjs'),probe)
  for(const heldout of [false,true]){
    const result=runCheck({independent:true,heldout,id:'probe',timeoutMs:10000,
      workerFiles:['source.mjs','probe.test.mjs'],
      files:{'hidden.mjs':createHash('sha256').update(probe).digest('hex')},
      argv:['node','--test','--test-reporter=tap',heldout?'${HELDOUT}/hidden.mjs':'probe.test.mjs']
    },{worktree,heldoutDir:root})
    assert.equal(result.status,'pass',JSON.stringify(result))
    assert.equal(result.counts.pass,1)
    if(heldout) assert.equal(result.output,undefined)
  }
})
