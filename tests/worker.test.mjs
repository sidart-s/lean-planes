import test from 'node:test'
import assert from 'node:assert/strict'
import { workerPlan } from '../scripts/worker.mjs'

const base={node:'/usr/bin/node',script:'/outside/writer.mjs',cwd:'/snapshot',args:[],ms:2200,mode:'writer'}
const check={...base,mode:'check',args:['--test','--test-reporter=tap'],script:'tests/**/*.test.mjs'}
const linux={platform:'linux',stat:path=>({isDirectory:()=>path==='/snapshot',isFile:()=>path!=='/snapshot'})}
const plan=options=>workerPlan({...base,...options},linux)

test('writer mounts no worktree and inherits no supervisor environment',()=>{
  const {command,args,env}=plan()
  assert.equal(command,'/usr/bin/prlimit')
  assert.deepEqual(env,{})
  assert.ok(!args.includes('/snapshot'))
  for(const flag of ['/usr/bin/bwrap','--unshare-all','--unshare-net','--clearenv',
    '--new-session','--die-with-parent','--disable-userns','--cpu=3:3','--core=0:0'])
    assert.ok(args.includes(flag))
  assert.ok(!args.includes('--bind'))
  assert.ok(args.includes('--jitless'))
  assert.deepEqual(args.slice(-2),['--','/task/writer.mjs'])
})

test('check sees only snapshot read-only and one optional heldout file',()=>{
  const {args}=plan(check)
  const i=args.indexOf('/snapshot')
  assert.deepEqual(args.slice(i-1,i+2),['--ro-bind','/snapshot','/work'])
  assert.equal(args.at(-1),'tests/**/*.test.mjs')
  const hidden=plan({...check,script:'/trusted/hidden.mjs'}).args
  assert.equal(hidden.at(-1),'/task/check.mjs')
  assert.ok(!hidden.includes('/trusted'))
})

test('native platform required',()=>assert.throws(()=>workerPlan(base,{platform:'darwin'})))
for(const [name,bad] of [
  ['relative writer',{script:'writer.mjs'}],['relative node',{node:'node'}],
  ['unsupported mode',{mode:'admin'}],['invalid timeout',{ms:0}],['overflow',{ms:3600001}],
  ['root snapshot',{...check,cwd:'/'}],['traversal',{...check,script:'tests/../../secret'}],
  ['injected flag',{...check,script:'--eval'}],['preload',{...check,args:['--require','bad']}],
  ['directory script',{script:'/snapshot'}],['host root',{script:'/'}],['relative snapshot',{...check,cwd:'elsewhere'}]
]) test('reject '+name,()=>assert.throws(()=>plan(bad)))
