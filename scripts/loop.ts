import { route, reviewRequired } from './routing.ts'
import type { Classification, Policy, Role } from './routing.ts'
import { change, fingerprint, hypothesisKey } from './failures.ts'
import type { Failure } from './failures.ts'

export type Ticket = Classification & {id:string, goal:string, hypothesis:string}
export type Usage = {usd:number,input:number,output:number}
export type Limits = Usage & {ms:number,retries:number}
export type Config = {policy:Policy, limits:Limits, protectedPaths?:string[], priorFailures?:number}
type Context = {goal:string, hypothesis:string, exploration:string, remaining:Limits}
type Response = {ok:boolean, usage:Usage|null, approved?:boolean, note?:string}
export type Check = {passed:boolean, changed:string[], failures:Failure[], hypothesis?:string}
export type Host = {
  now:()=>number
  call:(role:Role, context:Context)=>Response
  verify:(remainingMs:number)=>Check
}

const actions = {
  human:'Clarify the scope, risk and acceptance criteria with a human.',
  scope:'Inspect unexpected changes before proceeding.',
  usage:'Reconcile missing model usage before authorizing another request.',
  review:'Obtain independent approval of this exact change.',
  verification:'Run the independent acceptance check and capture its failures.',
  hypothesis:'Supply a new diagnostic hypothesis before retrying.',
  retries:'Inspect the remaining failure groups and revise the ticket.',
  usd:'Review spend and obtain a new cost allowance.',
  ms:'Review elapsed time and remaining work.',
  input:'Narrow context and reassess the input allowance.',
  output:'Reduce the required response and reassess the output allowance.',
  agent:'Inspect the failed role and its permissions.',
}
type Stop=keyof typeof actions
const dimensions=['input','output','usd'] as const

/** One synchronous invocation owns one ticket. Only trusted host callbacks can approve work. */
export function execute(ticket:Ticket, config:Config, host:Host) {
  const started=host.now()
  const limits={...config.limits}
  const plan=route(ticket,config.policy,config.protectedPaths)
  const spent:Usage={input:0,output:0,usd:0}
  const calls:{role:Role,usage:Usage|null,ok:boolean,approved?:boolean}[]=[]
  const checks:{passed:boolean,groups:string[],change:string,hypothesis:string}[]=[]
  const hypotheses=new Set<string>()
  let retries=0, exploration='', hypothesis=ticket.hypothesis
  const remaining=():Limits=>({
    retries:limits.retries-retries,ms:limits.ms-(host.now()-started),
    input:limits.input-spent.input,output:limits.output-spent.output,usd:limits.usd-spent.usd
  })
  function exhausted():Stop|undefined {
    const available=remaining()
    return (['ms',...dimensions] as const).find(k=>available[k]<=0 || !Number.isFinite(available[k]))
  }
  function finish(reason?:Stop) {
    const id=/^[a-z0-9_-]{1,64}$/i.test(ticket.id)?ticket.id:'unknown'
    const last=checks.at(-1)
    return {id,plan,calls,checks,retries,spent,elapsedMs:host.now()-started,
      status:reason?'handoff':'verified',reason:reason??'passed',firstPass:!reason && retries===0,
      handoff:reason?[id,reason,actions[reason], 'Last role '+(calls.at(-1)?.role??'none'),
        'Checks '+checks.length+', last '+(last?.change??'none')+', failure IDs '+(last?.groups.join(',')||'none')].join('\n'):null}
  }
  function call(role:Role):Stop|undefined {
    const limit=exhausted()
    if (limit) return limit
    let r:Response
    try { r=host.call(role,{goal:ticket.goal,hypothesis,exploration,remaining:remaining()}) }
    catch { r={ok:false,usage:null} }
    const usage=r?.usage
    const valid=usage && dimensions.every(k=>Number.isFinite(usage[k]) && usage[k]>=0 &&
      (k==='usd'||Number.isSafeInteger(usage[k])))
    const receipt={role,ok:r?.ok===true,usage:valid?{input:usage.input,output:usage.output,usd:usage.usd}:null,
      approved:role==='reviewer'?false:undefined}
    calls.push(receipt)
    if (!usage || !valid) return 'usage'
    for(const k of dimensions) spent[k]+=usage[k]
    const stop=exhausted()
    if(stop) return stop
    if(r.ok!==true) return 'agent'
    if(role==='reviewer'){
      if(r.approved!==true || checks.at(-1)?.passed!==true) return 'review'
      receipt.approved=true
    }
    if(role==='explorer') {
      if(!r.note || !/\S+\.\w+:\d+|\bNOT FOUND\b/.test(r.note)) return 'agent'
      exploration=r.note.slice(0,1000)
    }
  }

  if(plan.steps.includes('human') || !ticket.goal?.trim() || !Number.isSafeInteger(limits.retries) ||
     limits.retries<0 || !/^[a-z0-9_-]{1,64}$/i.test(ticket.id)) return finish('human')
  try { hypotheses.add(hypothesisKey(hypothesis)) } catch { return finish('hypothesis') }
  if(plan.steps.includes('explorer')) {
    const stop=call('explorer')
    if(stop) return finish(stop)
  }
  for (;;) {
    const stop=call('writer')
    if(stop) return finish(stop)
    let check:Check
    try {
      check=host.verify(remaining().ms)
      if(!Array.isArray(check.changed) || !check.changed.every(p=>ticket.files!.includes(p))) return finish('scope')
      const groups=[...new Set(check.failures.map(fingerprint))].sort()
      if(typeof check.passed!=='boolean' || check.passed!==(groups.length===0)) return finish('verification')
      checks.push({passed:check.passed,groups,hypothesis:hypothesisKey(hypothesis),
        change:check.passed?'resolved':change(checks.at(-1)?.groups??[],groups)})
    } catch { return finish('verification') }
    const limit=exhausted()
    if(limit) return finish(limit)
    if(check.passed) {
      if(!check.changed.length) return finish('verification')
      if(reviewRequired(plan,check.changed,config.protectedPaths)) return finish(call('reviewer'))
      return finish()
    }
    if(retries>=limits.retries) return finish('retries')
    hypothesis=check.hypothesis??''
    let key:string
    try { key=hypothesisKey(hypothesis) } catch { return finish('hypothesis') }
    if(hypotheses.has(key)) return finish('hypothesis')
    hypotheses.add(key)
    retries++
    if(config.priorFailures!==undefined && retries+config.priorFailures>=2 && !plan.steps.includes('reviewer')){
      plan.steps.push('reviewer')
      plan.reason+=', repeated failure'
    }
  }
}
