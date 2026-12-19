import { Worker } from 'node:worker_threads'
import { randomUUID } from 'node:crypto'
import { appendFileSync, lstatSync, mkdirSync, realpathSync, rmdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { binding, git } from '../slice.mjs'
import { loadRunnerConfig, outside, runCheck } from '../runner.mjs'
import { manifest } from '../snapshot.mjs'
import { classifyRisk } from '../risk.mjs'
import { worktrees } from './worktrees.mjs'
import { schedule } from './schedule.mjs'

function propose(workerData){
  return new Promise((resolve,reject)=>{
    const worker=new Worker(new URL('./writer.mjs',import.meta.url),{workerData,execArgv:[]})
    let proposal
    worker.once('message',value=>{proposal=value})
    worker.once('error',reject)
    worker.once('exit',code=>code===0 && proposal?resolve(proposal):reject(Error('writer interrupted')))
  })
}

// Offline pilot only. A trusted catalog supplies existing tracked source files,
// an exact snapshot, external adapters, checks and the expected root revision.
export async function pilot(settings,signal){
  if(process.platform!=='linux'||process.getuid()===0) throw Error('unprivileged Linux required')
  const {root,home,base,writer,runner,protect,files,tickets,limits,width=1,ms}=structuredClone(settings)
  if(!outside(home,root)||!outside(writer,root)||!outside(runner,root)||
    !Number.isSafeInteger(ms)||ms<1||ms>3600000||!Array.isArray(protect)||!protect.length)
    throw Error('invalid pilot settings')
  const adapter=realpathSync(writer)
  if(git(root,'rev-parse','--show-prefix').trim()) throw Error('repository root required')
  const checks=loadRunnerConfig(runner,{worktree:root})
  const pins=()=>binding({writer:adapter,runner},root)
  const frozen=pins()
  const trees=worktrees(root,base,git)
  if(!trees.fresh()) throw Error('stale base')
  const tracked=git(root,'ls-files','-z').split('\0').filter(Boolean)
  const inputs=manifest(files,[],protect.map(p=>p.replace(/\/$/,'')))
  if(!protect.every(p=>tracked.some(f=>f===p||f.startsWith(p.replace(/\/$/,'')+'/'))) ||
    !inputs.every(f=>tracked.includes(f)) ||
    tracked.some(f=>isTest(f)&&!inputs.includes(f))) throw Error('incomplete suite snapshot')
  function isTest(f){return /(^|\/)(tests?|__tests__|spec)\/.*\.[cm]?[jt]sx?$|[._-](test|spec)s?\./i.test(f)}
  for(const t of tickets){
    const scope=[...t.files,...(t.outputs??[])]
    if(!scope.every(f=>inputs.includes(f)&&!isTest(f)) ||
      classifyRisk({planned:scope,allowed:scope,changed:scope,risk:t.risk}).level!=='routine' ||
      !t.expected?.trim() || !t.negative?.trim()) throw Error('unsupported pilot scope')
    for(const [i,id] of ['suite',...t.verify].entries()){
      const c=checks.checks.get(id)
      if(!c||c.heldout!==(i>=2)||c.argv.length!==3||c.argv[1]!=='--test'||
        (i===1 && checks.checks.get('suite').argv[2]===c.argv[2])||
        !/^(?:.*\/)?node$/.test(c.argv[0])) throw Error('incomplete verification')
    }
  }
  const lock=join(home,'m18-active')
  const log=join(home,'m18-'+randomUUID()+'.jsonl')
  const record=data=>appendFileSync(log,JSON.stringify({at:Date.now(),...data})+'\n',{mode:0o600,flush:true})
  const deadline=Date.now()+ms
  const valid=()=>!signal?.aborted && Date.now()<deadline && trees.fresh() && pins()===frozen
  const host={
    trees:{...trees,fresh:valid},now:Date.now,
    async write(t,tree,attempt){
      const paths=[...t.files,...(t.outputs??[])]
      const ticket={id:t.id,files:paths,expected:t.expected,negative:t.negative}
      record({phase:'writing',tree,ticket:t.id,attempt,reserved:t.budget})
      const reply=await propose({tree,ticket,writer:adapter,remaining:{...t.budget,ms:deadline-Date.now()}})
      const {input,output,usd}=reply.usage??{}
      const usage=[input,output,usd].every(Number.isFinite)?{input,output,usd,attempts:1}:null
      record({phase:'receipt',ticket:t.id,attempt,usage})
      if(!usage || !valid()) return {usage}
      if(reply.retry===true && !reply.green) return {usage,retry:true}
      if(Object.keys(reply).some(k=>!['usage','green'].includes(k)) || !reply.green) return {usage}
      const changes=Object.entries(reply.green)
      if(!changes.length || changes.some(([f,text])=>!paths.includes(f)||typeof text!=='string'||
        /[\0\ufffd]/.test(text)||Buffer.byteLength(text)>262144)) return {usage}
      try {
        for(const [f,text] of changes){
          const path=join(tree,f),stat=lstatSync(path)
          if(realpathSync(path)!==path||!stat.isFile()||stat.nlink!==1) return {usage}
          writeFileSync(path,text)
        }
        git(tree,'--literal-pathspecs','add','--',...Object.keys(reply.green))
        git(tree,'-c','user.name=Local pilot','-c','user.email=pilot@localhost','commit','--no-gpg-sign','-qm',t.id)
        const commit=git(tree,'rev-parse','HEAD').trim()
        const changed=git(tree,'diff','--name-only','--no-renames','-z','HEAD^','HEAD').split('\0').filter(Boolean)
        if(!changed.length||!changed.every(f=>paths.includes(f))||git(tree,'status','--porcelain')) return {usage}
        return {usage,commit}
      } catch {return {usage}}
    },
    check(tree,id){
      const c=checks.checks.get(id)
      const result=runCheck({...c,argv:['node','--test','--test-reporter=tap',c.argv[2]],
        independent:true,workerFiles:inputs,timeoutMs:Math.min(c.timeoutMs,deadline-Date.now())},
        {worktree:tree,heldoutDir:checks.heldoutDir})
      const {counts}=result
      record({phase:'check',tree,revision:git(tree,'rev-parse','HEAD^{tree}').trim(),id,status:result.status,counts,ms:result.ms})
      return result.status==='pass' && counts?.pass>0 && counts.tests===counts.pass &&
        [counts.fail,counts.cancelled,counts.skipped,counts.todo].every(n=>n===0) && valid()
    }
  }
  mkdirSync(lock,{mode:0o700})
  const claims=tickets.map(({id,files,contracts,outputs,resources,dependsOn,verify,budget})=>
    ({id,files,contracts,outputs,resources,dependsOn,verify,budget}))
  record({phase:'start',base,frozen,limits,width,ms,claims})
  const result=await schedule(tickets,{width,limits,signal},host)
  record({phase:'finish',result})
  // Keep the lease on interruption or unknown spend for human reconciliation.
  if(!result.budget.blocked && !result.budget.active.length) rmdirSync(lock)
  return {...result,log}
}
