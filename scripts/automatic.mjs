import { route, reviewRequired } from './routing.ts'
import { classifyRisk } from './risk.mjs'

// Only the supervisor supplies these signals. Never parse them from task text.
const flags=['search','requireReview','ambiguous','conflict','exhausted','unknownUsage','invalid']
export function choose(ticket,signals={},protectedPaths=[],policy='auto'){
  const stop=(state,reason)=>({state,reason,steps:['human']})
  if(!['fixed','auto'].includes(policy) || !signals || typeof signals!=='object' ||
    Array.isArray(signals) || Object.keys(signals).some(k=>k==='failures'?
      !Number.isSafeInteger(signals[k]) || signals[k]<0 : !flags.includes(k) || typeof signals[k]!=='boolean'))
    return stop('blocked','invalid routing inputs')
  for(const k of ['unknownUsage','exhausted','conflict','invalid'])
    if(signals[k]) return stop('blocked',k)
  const initial=route(ticket,'adaptive',protectedPaths)
  const risk=classifyRisk({planned:ticket.files,allowed:ticket.files,changed:ticket.files,risk:ticket.risk})
  if(signals.ambiguous || initial.steps.includes('human') || risk.level!=='routine' ||
    reviewRequired({steps:[],reason:''},ticket.files,protectedPaths))
    return stop('decision',signals.ambiguous?'ambiguous intent':'risk or scope decision required')
  const reasons=[]
  if(signals.search) reasons.push('search required')
  if(signals.failures>=2) reasons.push('repeated failure')
  if(signals.requireReview) reasons.push('mandatory review')
  const selected=policy==='fixed'||reasons.length?'fixed':'adaptive'
  const plan=route(ticket,selected,protectedPaths)
  return {...plan,state:'review',selected,reason:[plan.reason,...reasons].join(', ')}
}

export function accounting(calls){
  const total={input:0,output:0,usd:0}
  for(const {usage} of calls) for(const k of Object.keys(total)){
    const n=usage?.[k]
    if(!Number.isFinite(n)||n<0||(k!=='usd'&&!Number.isSafeInteger(n))) return null
    total[k]+=n
    if(!Number.isFinite(total[k]) || (k!=='usd' && !Number.isSafeInteger(total[k]))) return null
  }
  return total
}
