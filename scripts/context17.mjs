// Callers supply only authorized text snapshots, including during rediscovery.
// Opaque session-local handles keep source text out of serialized diagnostics.
const cache=new WeakMap()

function entries(files){
  if(!files || typeof files!=='object' ||
    ![Object.prototype,null].includes(Object.getPrototypeOf(files))) throw Error('invalid snapshot')
  return Object.keys(files).sort().map(path=>{
    const text=files[path]
    if(!path.split('/').every(p=>/^[\w-][\w.-]*$/.test(p)) ||
      typeof text!=='string' || text.includes('\0')) throw Error('invalid evidence file')
    return [path,text]
  })
}

function lookup(rows,terms,index){
  const prior=cache.get(index)
  if(prior && prior.rows.length===rows.length && prior.terms.length===terms.length &&
    terms.every((term,i)=>term===prior.terms[i]) &&
    rows.every(([path,text],i)=>path===prior.rows[i][0] && text===prior.rows[i][1]))
    return prior
  const found=new Set()
  const matches=rows.filter(([,text])=>{
    let hit=false
    for(const term of terms) if(text.includes(term)){
      found.add(term)
      hit=true
    }
    return hit
  })
  const result={rows,terms,matches,missing:terms.filter(t=>!found.has(t)),index:Object.freeze({})}
  cache.set(result.index,result)
  return result
}

export function retrieve({files,required,mode='scoped',index,discover}){
  if(!['scoped','full'].includes(mode) || !Array.isArray(required) || !required.length ||
    Array.from(required).some(t=>typeof t!=='string' || !t.trim()) ||
    (discover!==undefined && typeof discover!=='function')) throw Error('invalid evidence request')
  const terms=[...new Set(required)].sort()
  let result=lookup(entries(files),terms,index)
  const retried=result.missing.length>0 && discover!==undefined
  if(retried) result=lookup(entries(discover([...result.missing])),terms)
  const ok=!result.missing.length
  const selected=mode==='full'?result.rows:result.matches
  return {ok,files:ok?Object.fromEntries(selected):{},index:result.index,
    invalidated:index!==undefined && result.index!==index,retried,missing:[...result.missing]}
}
