// One synchronous owner per batch. Internal USD arithmetic uses integer nanodollars.
const keys=['attempts','input','output','usd']
const zero=()=>({attempts:0,input:0,output:0,usd:0})
const display=a=>({...a,usd:a.usd/1e9})
function amount(value){
  const a=zero()
  for(const k of keys){
    const v=value?.[k]
    if(!Number.isFinite(v) || v<0) throw Error('invalid allowance')
    a[k]=k==='usd'?Math.round(v*1e9):v
    if(!Number.isSafeInteger(a[k]) || (k==='usd' && a[k]/1e9!==v))
      throw Error('unsupported allowance precision')
  }
  if(!a.attempts) throw Error('missing attempt')
  return a
}
function label(s){
  if(typeof s!=='string'|| !s || s.trim()!==s || /[\x00-\x1f]/.test(s)) throw Error('invalid claim')
  return s.normalize('NFC').toLowerCase()
}
function path(s){
  label(s)
  if(!s.split('/').every(p=>/^[A-Za-z0-9_-][A-Za-z0-9_.-]*$/.test(p) && !p.endsWith('.')))
    throw Error('unsafe path')
  return s.toLowerCase()
}
const overlap=(x,y)=>x===y || x.startsWith(y+'/') || y.startsWith(x+'/')

function ownership({files,outputs=[],contracts=[],resources=[]}){
  return {paths:[...files,...outputs,...contracts].map(path),locks:new Set(Array.from(resources,label))}
}
function intersects(a,b){
  return a.paths.some(x=>b.paths.some(y=>overlap(x,y))) || [...a.locks].some(k=>b.locks.has(k))
}
export const conflicts=(a,b)=>intersects(ownership(a),ownership(b))

export function ledger(limits){
  const cap=amount(limits),spent=zero(),reserved=zero(),active=new Map()
  let blocked=false

  function reserve({id,files,outputs=[],contracts=[],resources=[],budget}){
    label(id)
    if(![files,outputs,contracts,resources].every(Array.isArray) || !files.length)
      throw Error('invalid ownership')
    const claim=ownership({files,outputs,contracts,resources})
    const cost=amount(budget)
    if(blocked || active.has(id) || keys.some(k=>cost[k]>cap[k]-spent[k]-reserved[k])) return false
    for(const other of active.values()) if(intersects(claim,other)) return false
    for(const k of keys) reserved[k]+=cost[k]
    active.set(id,{...claim,cost})
    return true
  }

  function settle(id,usage){
    const claim=active.get(id)
    if(!claim) throw Error('no active reservation')
    let actual
    try { actual=amount(usage) } catch {
      // Preserve the outstanding reservation for reconciliation.
      blocked=true
      return false
    }
    const over=keys.some(k=>actual[k]>claim.cost[k])
    if(over) blocked=true
    for(const k of keys){
      spent[k]+=actual[k]
      reserved[k]-=claim.cost[k]
    }
    active.delete(id)
    return !over
  }

  function snapshot(){
    return {spent:display(spent),reserved:display(reserved),active:[...active.keys()],blocked}
  }
  // Only the scheduler may release a claim before a writer has started.
  function release(id){
    const claim=active.get(id)
    if(!claim) throw Error('no active reservation')
    for(const k of keys) reserved[k]-=claim.cost[k]
    active.delete(id)
  }
  return {reserve,settle,snapshot,release}
}
