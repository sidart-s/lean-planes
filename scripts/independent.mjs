// The external catalog owns the red test. Store a snapshot in the journal before dispatch.
const testPath=/(^|\/)(tests?|spec|__tests__)\/|[._-](test|spec)s?\.[a-z]+$/i
export function freezeDesign(slice,settings){
  const {red,requireReview=false}=settings.intents[slice.name]
  const source=slice.files.filter(f=>!testPath.test(f))
  const tests=slice.files.filter(f=>testPath.test(f))
  if(!source.length || !tests.length || !red || typeof red!=='object' || Array.isArray(red) ||
    typeof requireReview!=='boolean' || Object.keys(red).length!==tests.length ||
    !tests.every(f=>Object.hasOwn(red,f) && typeof red[f]==='string' && red[f].trim()) ||
    settings.protect.some(p=>slice.files.some(f=>f===p || f.startsWith(p.replace(/\/$/,'')+'/'))))
    throw Error('invalid independent design')
  return {red:{...red},source,requireReview}
}
const original=s=>s.request.slices.find(x=>x.ticket===s.ticket.id)
export function visible(s){
  const {ticket:id,expected,negative,design}=original(s)
  return {id,expected,negative,files:design.source}
}
export function combine(s,proposal){
  const {source,red}=original(s).design
  const {green}=proposal
  if(Object.keys(proposal).some(k=>!['green','usage'].includes(k)) ||
    !green || typeof green!=='object' || Array.isArray(green) || !Object.keys(green).length ||
    Object.keys(green).some(f=>!source.includes(f))) throw Error('invalid independent proposal')
  return {red,green}
}

// Require the Node TAP reporter's complete, unambiguous top-level totals.
export function counts(output){
  const totals={}
  for(const key of ['tests','pass','fail','cancelled','skipped','todo']){
    const matches=[...output.matchAll(new RegExp('^# '+key+' ([0-9]+)\\r?$','gm'))]
    if(matches.length!==1) return null
    totals[key]=Number(matches[0][1])
  }
  return totals
}
function complete(c){
  return c && c.tests>0 && c.tests===c.pass+c.fail &&
    c.skipped===0 && c.todo===0 && c.cancelled===0
}
export function proof(s,grade){
  const {verify}=original(s)
  if(JSON.stringify(verify)!==JSON.stringify(s.ticket.verify) || verify.length<3 ||
    !Array.isArray(grade.results) || grade.results.length!==verify.length)
    return 'mandatory check list mismatch'
  const red=grade.redEvidence
  if(red?.exit!==1 || red.assertion!==true || !complete(red.counts) || !red.counts.fail)
    return 'missing failing base assertion: '+verify[0]
  for(const [i,id] of verify.entries()){
    const r=grade.results[i]
    if(r?.id!==id || r.status!=='pass' || r.exit!==0 || r.timedOut!==false || r.signal!==null ||
      !complete(r.counts) || r.counts.fail!==0) return 'invalid mandatory result: '+id
  }
  return grade.pass===true && grade.level==='full' ? null : 'full grade rejected'
}
