import { ledger, conflicts } from './ledger.mjs'

function validate(items,limits){
  const ids=new Set()
  const valid=x=>typeof x==='string' && /^[A-Za-z0-9][A-Za-z0-9_-]{0,95}$/.test(x)
  if(!Array.isArray(items)||!items.length) return false
  for(const t of items){
    if(!valid(t.id)||ids.has(t.id)||t.id==='integration'||!Array.isArray(t.dependsOn)||
      !Array.isArray(t.verify)||t.verify.length<2||!t.verify.every(valid)||t.verify.includes('suite')||
      new Set(t.verify).size!==t.verify.length||t.budget.attempts!==1||!ledger(limits).reserve(t)) return false
    ids.add(t.id)
  }
  const pending=new Set(ids)
  while(pending.size){
    const next=items.find(t=>pending.has(t.id)&&t.dependsOn.every(id=>ids.has(id)&&!pending.has(id)))
    if(!next) return false
    pending.delete(next.id)
  }
  return true
}

// A single owner makes all reservations synchronously before launching a wave.
// Host callbacks are trusted supervisor operations. Writer output cannot grade itself.
export async function schedule(items,{width=1,limits,signal},host){
  const {trees,now}=host
  const start=now(),pool=ledger(limits),attempts=[],candidates=[],integration=[]
  const result=(status,reason)=>({status,reason,attempts,candidates,integration,
    budget:pool.snapshot(),elapsedMs:now()-start})
  const stop=reason=>result('blocked',reason)
  let tickets
  try {
    if(!Number.isSafeInteger(width)||width<1||width>8||!validate(items,limits)) return stop('invalid batch')
    tickets=JSON.parse(JSON.stringify(items))
  } catch { return stop('invalid batch') }
  const pending=new Map(tickets.map(t=>[t.id,t]))
  const byId=new Map(pending)
  // A serial control must not inherit unrelated commits just because it ran later.
  function parents(t){
    const required=new Set(t.dependsOn)
    for(const c of candidates.slice().reverse()){
      if(!required.has(c.id)&&!conflicts(t,byId.get(c.id))) continue
      required.add(c.id)
      for(const id of c.parents) required.add(id)
    }
    return candidates.filter(c=>required.has(c.id))
  }
  const done=new Set()
  const guard=()=>signal?.aborted?'cancelled':!trees.fresh()?'stale base':null
  const check=async(tree,ids,log)=>{
    for(const id of ids){
      const halt=guard()
      if(halt) return halt
      let pass=false
      try {pass=await host.check(tree,id)===true} catch {}
      log.push({id,pass})
    }
    return log.every(c=>c.pass)?null:'verification failed'
  }
  async function run(t,ancestors){
    const id=t.id,number=1+attempts.filter(a=>a.id===id).length
    const entry={id,number,reservation:{...t.budget},checks:[],parents:ancestors.map(c=>c.id)}
    attempts.push(entry)
    let dispatched=false,settled=false,keep=false
    try {
      const halt=guard()
      if(halt) return entry.failure=halt
      entry.tree=trees.open(id,ancestors.map(c=>c.commit))
      const before=guard()
      if(before) return entry.failure=before
      dispatched=true
      const response=await host.write(JSON.parse(JSON.stringify(t)),entry.tree,number)
      entry.usage=response?.usage??null
      const ok=pool.settle(id,entry.usage)
      settled=true
      if(!ok) return entry.failure='usage unresolved or exceeded'
      if(response.retry===true && !response.commit){
        entry.retry=true
        return null
      }
      if(typeof response.commit!=='string'||!response.commit) return entry.failure='writer failed'
      entry.commit=response.commit
      keep=true
      const failure=await check(entry.tree,t.verify,entry.checks)
      if(failure) return entry.failure=failure
      return null
    } catch(error){
      return entry.failure=['integration conflict','stale base'].includes(error.message)?error.message:'writer interrupted'
    } finally {
      if(!dispatched) pool.release(id)
      else if(!settled) pool.settle(id,null)
      if(entry.tree&&!keep) trees.close(entry.tree)
    }
  }
  try {
    while(pending.size){
      const halt=guard()
      if(halt) return stop(halt)
      const wave=[]
      for(const t of pending.values()){
        if(t.dependsOn.every(id=>done.has(id)) && pool.reserve(t)) wave.push(t)
        if(wave.length===width) break
      }
      if(!wave.length) return stop('insufficient allowance')
      const offset=attempts.length
      const results=await Promise.allSettled(wave.map(t=>run(t,parents(t))))
      for(const a of attempts.slice(offset)){
        if(!a.commit||a.failure) continue
        candidates.push({id:a.id,commit:a.commit,tree:a.tree,parents:a.parents})
        pending.delete(a.id)
        done.add(a.id)
      }
      if(results.some(r=>r.status==='rejected')) return stop('cleanup or accounting failed')
      const failure=results.find(r=>r.value)
      if(failure) return stop(failure.value)
    }
    const halt=guard()
    if(halt) return stop(halt)
    const tree=trees.open('integration',candidates.map(c=>c.commit))
    let failure
    try {
      const checks=[...new Set(candidates.flatMap(c=>byId.get(c.id).verify)),'suite']
      failure=await check(tree,checks,integration)
    } finally {trees.close(tree)}
    failure=guard()||failure
    return failure?stop(failure):result('review','human approval required')
  } catch(error){
    return stop(['stale base','integration conflict'].includes(error.message)?error.message:'integration interrupted')
  }
}
