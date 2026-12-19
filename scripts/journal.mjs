// Mutate only the controller's transaction-local job. The factory commits the
// lease with the phase transition before dispatching any external work.
const targets=new Map([
  ['preparing','retry'],['writing','blocked'],['verifying','written'],['accepting','review']
])
function entry(s,id,phase,reservation){
  return {id,phase,lease:{pid:s.pid??null,since:s.since??null},reservation,
    before:s.total ? {...s.total} : null}
}

export function begin(s,id,phase,remaining){
  const journal=s.journal??=[]
  if(!targets.has(phase) || typeof id!=='string' || !id ||
    journal.some(a=>a.id===id || !a.result)) throw Error('invalid attempt lease')
  if(!remaining || !['input','output','usd','ms'].every(k=>
    Number.isFinite(remaining[k]) && remaining[k]>=0)) throw Error('invalid reservation')
  journal.push(entry(s,id,phase,{...remaining}))
}

export function finishAttempt(s,status,reason){
  const attempt=s.journal?.at(-1)
  if(!attempt || attempt.result) return
  attempt.result={status,reason:reason??null,total:{...s.total},
    usage:attempt.phase==='writing' && s.usage ? {...s.usage} : null}
}

// Called before closing a dead owner's lease. A second interruption of
// preparation or verification requires reconciliation instead of another retry.
export function interrupted(s){
  const journal=s.journal??=[]
  let attempt=journal.at(-1)
  if(!attempt || (attempt.result && attempt.phase!==s.status)){
    // Pre-journal job. Preserve the unknown reservation explicitly.
    attempt=entry(s,null,s.status,null)
    journal.push(attempt)
  }
  if(attempt.result) return 'blocked'
  attempt.interrupted=true
  const phase=attempt.phase
  if((phase==='verifying' || phase==='preparing') &&
    journal.some(a=>a!==attempt && a.phase===phase && a.interrupted)) return 'blocked'
  return targets.get(phase)??'blocked'
}
