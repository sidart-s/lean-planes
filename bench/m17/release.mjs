// One final outcome per assigned task. Usage includes every failed call and retry.
// Supply matched cohorts separately for each route and experimental factor.
function summarize(rows){
  const assigned=rows.length
  const valid=assigned>0 && new Set(rows.map(r=>r.id)).size===assigned &&
    rows.every(r=>typeof r.id==='string' && r.id && typeof r.experiment==='string' && r.experiment &&
      ['verified','firstPass','critical'].every(k=>typeof r[k]==='boolean') &&
      (!r.firstPass || r.verified) &&
      ['usd','input','output','elapsedMs'].every(k=>Number.isFinite(r[k]) && r[k]>=0) &&
      Number.isSafeInteger(r.input) && Number.isSafeInteger(r.output))
  const totals={}
  const complete=valid && ['input','output','elapsedMs','usd'].every(k=>{
    totals[k]=rows.reduce((v,r)=>v+r[k],0)
    return ['input','output'].includes(k)?Number.isSafeInteger(totals[k]):Number.isFinite(totals[k])
  })
  const sum=k=>complete?totals[k]:null
  const passed=rows.filter(r=>r.verified===true).length
  return {assigned,complete,passed,firstPass:rows.filter(r=>r.firstPass===true).length,
    input:sum('input'),output:sum('output'),elapsedMs:sum('elapsedMs'),usd:sum('usd'),
    perSuccess:complete && passed?sum('usd')/passed:null}
}
export function compare(control,trial){
  const baseline=summarize(control),candidate=summarize(trial)
  const prior=new Map(control.map(r=>[r.id,r]))
  const matched=baseline.complete && candidate.complete && control.length===trial.length &&
    [...control,...trial].every(r=>r.experiment===control[0].experiment && prior.has(r.id))
  const losses=trial.filter(r=>prior.get(r.id)?.verified && !r.verified).map(r=>r.id)
  const eligible=matched && baseline.passed>0 && candidate.passed>=baseline.passed &&
    !trial.some(r=>r.critical) && candidate.perSuccess<baseline.perSuccess
  return {baseline,candidate,matched,losses,decision:eligible?'eligible for review':'retain baseline'}
}
