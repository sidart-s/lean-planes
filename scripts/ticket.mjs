import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { route } from './routing.ts'
import { execute } from './loop.ts'
import { namesSecret } from '../hooks/lib.ts'
import { choose, accounting } from './automatic.mjs'
import { retrieve } from './context17.mjs'

const budgets = {
  small: {retries:1,usd:1,ms:180000,input:200000,output:12000},
  broad: {retries:2,usd:2,ms:360000,input:400000,output:24000},
}

// Only explicit, unambiguous fields. Ticket content cannot set policy, limits or executable commands.
export function preflight(text,options={}) {
  const lines=text.split(/\r?\n/).map(s=>s.trim())
  const field=name=>{
    const matches=lines.filter(s=>s.toLowerCase().startsWith(name.toLowerCase()+':'))
    return matches.length===1 ? matches[0].slice(name.length+1).trim() : ''
  }
  const titles=lines.filter(s=>s.startsWith('# '))
  const title=titles.length===1 && /^# (T-\d+):\s+(.+)$/i.exec(titles[0])
  const files=field('Files likely touched').split(',').map(p=>p.trim().replaceAll('\\','/'))
  const where=lines.indexOf('Done when:')
  const criteria=[]
  if(where>=0) for(const line of lines.slice(where+1)) {
    if(!line.startsWith('- ')) break
    criteria.push(line.slice(2))
  }
  const scope=field('Scope').toLowerCase()
  const broad=scope==='broad' || files.length>3
  const ticket={
    id:title?.[1]??'', goal:[title?.[2],'Allowed files: '+files.join(', '),...criteria].join('\n'),
    scope:scope==='small' && broad?'broad':scope, risk:field('Risk').toLowerCase(),
    files,hypothesis:field('Hypothesis')
  }
  if(!title || !criteria.length || lines.filter(s=>s==='Done when:').length!==1 ||
      !ticket.hypothesis || !title?.[2]?.trim() || files.some(p=>namesSecret(p)) ||
      new Set(files.map(s=>s.toLowerCase())).size!==files.length) ticket.risk='unknown'
  const config={policy:options.policy??'fixed', protectedPaths:options.protectedPaths??[],
    limits:{...budgets[broad?'broad':'small'],...options.limits}}
  if(!Array.isArray(config.protectedPaths) || config.protectedPaths.some(x=>typeof x!=='string'||!x.trim()))
    throw Error('Invalid protected path configuration')
  const plan=config.policy==='auto'?choose(ticket,options.signals,config.protectedPaths):
    route(ticket,config.policy,config.protectedPaths)
  return {ticket,plan,config}
}

export function runTicket(text,options,host) {
  const {ticket,config,plan}=preflight(text,options)
  if(config.policy!=='auto') return execute(ticket,config,host)
  const start=host.now()
  const stop=reason=>({id:ticket.id,status:'handoff',reason,plan,calls:[],checks:[],
    spent:accounting([]),total:accounting([]),elapsedMs:host.now()-start,firstPass:false,retries:0})
  if(plan.state!=='review') return stop(plan.reason)
  let evidence
  if(options.evidence!==undefined){
    evidence=retrieve(options.evidence)
    if(!evidence.ok) return stop('missing evidence')
  }
  const limits={...config.limits,ms:config.limits.ms-(host.now()-start)}
  const result=execute(ticket,{...config,limits,policy:plan.selected,priorFailures:options.signals?.failures??0},{
    now:()=>host.now(),verify:ms=>host.verify(ms),
    call:(role,context)=>host.call(role,role==='writer' && evidence?
      {...context,evidence:evidence.files}:context)
  })
  if(result.plan.steps.includes('reviewer') && !plan.steps.includes('reviewer')){
    plan.steps=[...result.plan.steps]
    plan.reason+=', repeated failure'
  }
  return {...result,plan,elapsedMs:host.now()-start,total:accounting(result.calls),
    calls:result.calls.map(c=>({...c,model:host.models?.[c.role]??null})),
    retrieval:evidence && {paths:Object.keys(evidence.files),retried:evidence.retried,invalidated:evidence.invalidated}}
}

if(process.argv[1] && pathToFileURL(process.argv[1]).href===import.meta.url) {
  const [path,policy='fixed']=process.argv.slice(2)
  if(!path) throw Error('Usage: node scripts/ticket.mjs ticket.md [fixed|adaptive|auto]')
  const {ticket,plan,config}=preflight(readFileSync(path,'utf8'),{policy})
  console.log(JSON.stringify({id:ticket.id,plan,config},null,2))
  if(plan.steps.includes('human')) process.exitCode=2
}
