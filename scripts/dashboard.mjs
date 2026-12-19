import {readFileSync,existsSync,lstatSync} from 'node:fs'
import {homedir} from 'node:os'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {factory} from './factory.mjs'
import {hash} from './slice.mjs'
import {measure} from '../hooks/lib.ts'

export function control(f,id,action,revision){
  if(!['pause','resume','cancel','recover'].includes(action) || !Number.isSafeInteger(revision))
    throw Error('invalid dashboard request')
  const result=f.act(id,action,undefined,undefined,revision)
  return result.pending?'queued '+result.pending:result.status
}

export function telemetry(data){
  return data.runs.filter(r=>r.steps>0).sort((a,b)=>a.startedAt-b.startedAt).slice(-80).map(r=>{
    const {estimate,tokens,gaps}=measure(r)
    const models=Object.entries(r.models)
    const requests=pattern=>models.filter(([name])=>pattern.test(name)).reduce((n,[,b])=>n+b.requests,0)
    return {task:r.taskId||r.branch||r.id,phase:r.phase,execution:requests(/sonnet/i),
      judgment:requests(/opus/i),exploration:requests(/haiku/i),reviews:r.reviewCalls,
      usd:estimate,context:r.peakContext||null,cache:gaps.some(g=>g!=='cache duration')?null:tokens.cacheRead}
  })
}

function preview(s){
  if(!s.digest)return []
  try{
    const load=name=>{
      const path=join(s.dir,name)
      const info=lstatSync(path)
      if(!info.isFile() || info.size>1024*1024)throw Error()
      return readFileSync(path)
    }
    const {digest,...report}=JSON.parse(load('review.json'))
    const patch=load('change.patch')
    if(digest!==s.digest || hash(JSON.stringify(report))!==digest || hash(patch)!==report.patchHash)
      throw Error()
    const lines=patch.toString().split(/\r?\n/)
    return lines.slice(0,60).map(s=>s.slice(0,200)).concat(lines.length>60?['… open package for full patch']:[])
  }catch{return ['Preview unavailable or evidence changed']}
}

export function snapshot(f){
  return {jobs:f.list().slice(-80).reverse().map(({id})=>{
    const s=f.get(id)
    const checks=Object.entries(s.grade?.checks??{}).map(([k,v])=>(v===true?'PASS ':v===false?'FAIL ':'? ')+k)
    return {id,ticket:s.ticket.id,status:s.status,revision:s.audit.length,usd:s.total?.usd,
      history:s.audit.map(a=>a.at.slice(0,19)+' '+a.status),
      checks,diff:preview(s),package:s.digest?join(s.dir,'review.json'):null,patch:s.digest?join(s.dir,'change.patch'):null}
  })}
}

if(process.argv[1] && pathToFileURL(process.argv[1]).href===import.meta.url){
  const [action,id,revision]=process.argv.slice(2)
  const home=join(homedir(),'.lean-planes','factory')
  const file=process.env.LEAN_DASH_EXPORT||join(homedir(),'.claude','lean-planes','runs.json')
  let jobs=[],runs=[],notice='',f
  try{
    if(existsSync(join(home,'factory.db'))){
      f=factory(process.cwd(),home)
      if(action) notice=control(f,id,action,Number(revision))
      jobs=snapshot(f).jobs
    }else if(action) throw Error('missing factory')
  }catch{notice=action?'Action not confirmed. Refresh to check job state.':'Factory unavailable in this repository'}
  finally{f?.close()}
  try{if(existsSync(file))runs=telemetry(JSON.parse(readFileSync(file,'utf8')))}
  catch{notice+=' Invalid export'}
  console.log(JSON.stringify({jobs,runs,notice}))
}
