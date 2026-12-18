import { createHash } from 'node:crypto'
import { isDeepStrictEqual } from 'node:util'
import { encode, decode } from '@toon-format/toon'

type Packet = {format: 'raw' | 'json' | 'toon', text:string}
type Evidence = {key:string, model:string, json:number, toon:number, verified:boolean}
export const model = 'claude-sonnet-5-5'
export const measureKey = (data:unknown) =>
  createHash('sha256').update(JSON.stringify(data)).digest('hex')

/** Only these public benchmark fields belong in a run summary. */
export function project(rows:unknown) {
  if (!Array.isArray(rows)) throw Error('Expected run array')
  return rows.map(({task,outcome,reads,errors,outputTokens,elapsedMs}) => {
    if (typeof task !== 'string' || !/^[a-z][a-z0-9_-]{0,63}$/.test(task) ||
        !['pass','fail','ungraded','error'].includes(outcome) ||
        ![reads,errors,outputTokens,elapsedMs].every(n=>Number.isSafeInteger(n) && n>=0))
      throw Error('Invalid run')
    return {task,outcome,reads,errors,outputTokens,elapsedMs}
  })
}

export function unpack(p:Packet) {
  if (p.format === 'raw') return p.text
  if (p.format === 'json') return JSON.parse(p.text)
  if (p.format === 'toon') return decode(p.text,{strict:true})
  throw Error('Unknown format')
}

/** No extrapolation from bytes or neighboring tables. This trial only targets the pinned model. */
export function packet(kind:'code'|'patch'|'runs'|'data', input:unknown, evidence?:Evidence):Packet {
  if (kind === 'code' || kind === 'patch') {
    if (typeof input !== 'string') throw Error('Expected raw text')
    return {format:'raw',text:input}
  }
  const data = kind === 'runs' ? project(input) : input
  const json:Packet = {format:'json',text:JSON.stringify(data)}
  if (!isDeepStrictEqual(unpack(json),data)) throw Error('Not lossless JSON')
  if (kind !== 'runs' || !evidence?.verified || evidence.model !== model ||
      evidence.key !== measureKey(data) || !Number.isSafeInteger(evidence.json) ||
      !Number.isSafeInteger(evidence.toon) || evidence.toon<=0 || evidence.toon>=evidence.json) return json
  try {
    const candidate:Packet = {format:'toon',text:encode(data)}
    if (isDeepStrictEqual(unpack(candidate),data)) return candidate
  } catch {
    // Unsupported data must still be readable with the baseline decoder.
  }
  return json
}
