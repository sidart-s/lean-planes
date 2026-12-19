// The caller supplies a trusted catalog. Repository content is never an input.
const line = x => typeof x==='string' && x.trim()===x && x.length>0 && !/[\x00-\x1f\x7f\u2028\u2029]/.test(x)
const ticketId = i => 'T-'+String(i+1).padStart(3,'0')

export function compile(request, config, checks=new Map()) {
  const {id,message}=request
  if (Object.keys(request).some(k=>!['id','message'].includes(k)) ||
      !line(id) || !/^[\w.-]{1,100}$/.test(id) || typeof message!=='string') throw Error('invalid request')
  const {allowed,intents,limits}=config
  if (!Array.isArray(allowed) || !['ms','attempts','usd','input','output'].every(k=>
    Number.isFinite(limits?.[k]) && limits[k]>0 && (k==='usd'||Number.isSafeInteger(limits[k]))))
    throw Error('invalid scope or budget')
  const names=message.split(/\r?\n/).map(x=>x.trim())
  if (names.length>100 || new Set(names).size!==names.length) throw Error('duplicate or excessive intents')
  const ids=names.map((name,i)=>{
    if (!line(name) || !Object.hasOwn(intents,name)) throw Error('unsupported intent')
    const number=intents[name].ticket ?? ticketId(i)
    if(!line(number)||!/^T-(?!000$)\d{3}$/.test(number)) throw Error('invalid ticket id')
    return number
  })
  if(new Set(ids).size!==ids.length) throw Error('duplicate ticket id')
  const slices=names.map((name,i)=>{
    const {files,expected,negative,risk,requires=[],decision}=intents[name]
    if (!line(expected)||!line(negative)||!['low','high','unclear'].includes(risk)||
        !Array.isArray(files)||!files.length||files.length>3||!files.every(f=>
          line(f)&&allowed.includes(f)&&f.split('/').every(p=>/^[\w-][\w.-]*$/.test(p)))||
        new Set(files.map(f=>f.toLowerCase())).size!==files.length) throw Error('invalid intent or scope')
    if (decision && (!Array.isArray(decision.options)||decision.options.length<2||
      !decision.options.every(line)||!decision.options.includes(decision.recommendation)||!line(decision.impact)))
      throw Error('invalid decision')
    if(!Array.isArray(requires)||new Set(requires).size!==requires.length) throw Error('invalid prerequisites')
    const dependencies=requires.map(dep=>{
      const index=names.indexOf(dep)
      if(index<0) throw Error('missing dependency')
      return ids[index]
    })
    const ticket=ids[i]
    const verify=['reproducer-'+ticket,'suite','heldout-'+ticket]
    if(checks.has('property-'+ticket)) verify.push('property-'+ticket)
    return {ticket,name,files,expected,negative,risk,decision,dependencies,verify}
  })
  const pending=new Map(slices.map(s=>[s.ticket,s]))
  const paused=[],ready=[]
  while(pending.size){
    const next=[...pending.values()].find(s=>s.dependencies.every(d=>!pending.has(d)))
    if(!next) throw Error('dependency cycle')
    pending.delete(next.ticket)
    if(next.decision||next.risk!=='low'||next.dependencies.some(d=>paused.includes(d))) paused.push(next.ticket)
    else if(!next.dependencies.length) ready.push(next.ticket)
  }
  const decisions=slices.filter(s=>s.decision).map(s=>({
    ticket:s.ticket,choice:s.name,options:s.decision.options,
    recommendation:s.decision.recommendation,impact:s.decision.impact
  }))
  return {id,message,budget:{...limits},slices,ready,paused,
    exclusions:['No external actions','No edits outside listed files'],
    assumptions:['Preserve unspecified behavior'],
    questions:decisions.length ? [{prompt:'Which options should these changes use?',decisions}] : [],
    trace:slices.map(s=>({criterion:s.expected,ticket:s.ticket,check:s.verify[0],evidence:s.verify})),
    documents:slices.map(documentFor)}
}

function documentFor(s){
  return ['# '+s.ticket+': '+s.name,'Depends on: '+(s.dependencies.join(', ')||'none'),
    'Parallel-safe: no','Scope: small','Risk: '+s.risk,'Files likely touched: '+s.files.join(', '),
    'Hypothesis: '+s.name,'Expected behavior: '+s.expected,'Negative case: '+s.negative,
    'Failing test to write first: '+s.expected,'Verify: '+s.verify.join(', '),
    'Done when:','- '+s.expected].join('\n')
}
