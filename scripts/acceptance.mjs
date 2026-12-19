import { classifyRisk } from './risk.mjs'

// Version the classifier and the decision table together. No execution capabilities.
const version='local-v3'
const required=['verification_complete','reproducer_red_before','reproducer_passes',
  'suite_passes','heldout_passes','tests_not_weakened','fixtures_untouched','test_touched','size_ok']
const present=x=>typeof x==='string' && x.trim().length>0

export function observe(report,changed,hash,action='local',policy=version) {
  if(![version,'local-v2','local-v1'].includes(policy)) throw Error('unknown policy')
  const {request,ticket,base,head,patchHash,grade,runnerBinding,total,limits,outcome}=report
  const slice=request?.slices?.find(s=>s.ticket===ticket?.id)
  // M13 compiles these exact files against the external allowlist before dispatch.
  const planned=slice?.files
  const risk=classifyRisk({planned,allowed:planned,changed,risk:slice?.risk})
  const digest=value=>hash(JSON.stringify(value))
  const binding={
    version:policy,request:request?.id,spec:digest([request,ticket]),base,head,candidate:patchHash,
    evidence:digest([runnerBinding,grade,total,limits,outcome,changed,action])
  }
  const checks=grade?.checks
  const budgetOK=['input','output','usd','ms','attempts'].every(k=>
    Number.isFinite(total?.[k]) && total[k]>=0 && Number.isFinite(limits?.[k]) &&
    (policy!==version || k==='usd' || (Number.isSafeInteger(total[k]) && Number.isSafeInteger(limits[k]))) &&
    total[k]<limits[k])
  function predict(){
    if(action!=='local') return 'authorization'
    if(risk.reasons.some(x=>['invalid-diff','undeclared-change','outside-scope'].includes(x)) ||
      grade?.pass===false || Object.values(checks??{}).includes(false)) return 'blocked'
    if(slice?.decision || risk.level==='critical') return 'decision'
    if(risk.level==='unknown' || !Object.values(binding).every(present) ||
      !present(runnerBinding) || outcome!=='review' || !budgetOK || total.attempts<1 ||
      grade?.pass!==true || grade.level!=='full' || !Array.isArray(grade.review) ||
      !required.every(k=>checks?.[k]===true)) return 'checkpoint'
    if((policy!=='local-v1' && slice?.design?.requireReview) || risk.level==='review' || total.attempts>1 || grade.review.length) return 'review'
    return 'eligible'
  }
  return {mode:'observe',prediction:predict(),risk,binding,grants:[]}
}

// Compare a sealed report with a fresh controller computation, never a writer claim.
export function current(saved,fresh){
  return [version,'local-v2','local-v1'].includes(fresh?.binding?.version) &&
    ['request','spec','base','head','candidate','evidence'].every(k=>present(fresh.binding[k])) &&
    JSON.stringify(saved)===JSON.stringify(fresh)
}
