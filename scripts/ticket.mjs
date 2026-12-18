import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { route } from './routing.ts'
import { execute } from './loop.ts'
import { namesSecret } from '../hooks/lib.ts'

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
  const plan=route(ticket,config.policy,config.protectedPaths)
  return {ticket,plan,config}
}

export function runTicket(text,options,host) {
  const {ticket,config}=preflight(text,options)
  return execute(ticket,config,host)
}

if(process.argv[1] && pathToFileURL(process.argv[1]).href===import.meta.url) {
  const [path,policy='fixed']=process.argv.slice(2)
  if(!path) throw Error('Usage: node scripts/ticket.mjs ticket.md [fixed|adaptive]')
  const {ticket,plan,config}=preflight(readFileSync(path,'utf8'),{policy})
  console.log(JSON.stringify({id:ticket.id,plan,config},null,2))
  if(plan.steps.includes('human')) process.exitCode=2
}
