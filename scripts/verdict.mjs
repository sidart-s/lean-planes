// Only the controller supplies policy, reviewer output and candidate file contents.
// A matching citation checks provenance of the quoted line, not reviewer identity.
const deny=reason=>({ok:false,reason})
const record=x=>x!==null && typeof x==='object' && !Array.isArray(x)
const validDigest=x=>typeof x==='string' && /^[a-f0-9]{64}$/.test(x)

export function assessVerdict(input) {
  if(!record(input) || typeof input.required!=='boolean') return deny('invalid verdict policy')
  const {digest,required,verdict,paths}=input
  if(!validDigest(digest)) return deny('invalid review digest')
  if(verdict===undefined) return required ? deny('missing independent verdict') :
    {ok:true,reason:'not required'}
  if(!record(verdict) || !validDigest(verdict.digest)) return deny('invalid independent verdict')
  if(verdict.digest!==digest) return deny('stale independent verdict')
  if(verdict.decision!=='approve') return deny('independent approval denied')
  if(!Array.isArray(verdict.citations) || !verdict.citations.length)
    return deny('missing independent citations')

  // Require an exact, nonblank, one-based line in a controller-selected file.
  const lines=new Map()
  for(const citation of verdict.citations){
    if(!record(citation)) return deny('invalid independent citation')
    const {path,line,text}=citation
    if(typeof path!=='string' || !path.split('/').every(p=>/^[\w-][\w.-]*$/.test(p)) ||
       !record(paths) || !Object.hasOwn(paths,path) || typeof paths[path]!=='string' ||
       !Number.isSafeInteger(line) || line<1 || typeof text!=='string' || !text.trim())
      return deny('invalid independent citation')
    if(!lines.has(path)) lines.set(path,paths[path].split(/\r?\n/))
    if(lines.get(path)[line-1]!==text) return deny('invalid independent citation')
  }
  return {ok:true,reason:'approved'}
}
