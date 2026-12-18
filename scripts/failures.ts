import { createHash } from 'node:crypto'

export type Failure = {test:string, location:string, diagnostic:string}
const digest=(value:string)=>createHash('sha256').update(value).digest('hex')
const normalize=(text:string)=>text.trim().replace(/\s+/g,' ')

/** Retain meaningful numbers (assertion values, line and column). Don't store raw diagnostics. */
export function fingerprint({test,location,diagnostic}:Failure):string {
  const message=normalize(diagnostic.replace(/\s*[(\[]\d+(?:\.\d+)?\s*(?:ms|s)[)\]]\s*$/i,''))
  if (!message || !test.trim()) throw Error('Missing failure evidence')
  return digest(JSON.stringify([normalize(test),location.trim().replaceAll('\\','/'),message]))
}

export function change(previous:string[], current:string[]) {
  if (!previous.length) return 'initial'
  const before=new Set(previous), after=new Set(current)
  const added=current.some(key=>!before.has(key))
  const removed=previous.some(key=>!after.has(key))
  if (added && removed) return 'changed'
  return removed?'progress':added?'regression':'equivalent'
}

export function hypothesisKey(text:string) {
  const key=normalize(text.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' '))
  if (!key) throw Error('Missing hypothesis')
  return digest(key)
}
