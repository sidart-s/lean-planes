import { isDeepStrictEqual } from 'node:util'
import { decode } from '@toon-format/toon'
import { records } from './fixtures.mjs'

export const expected=records.map(({task,outcome,errors})=>({task,outcome,errors}))
export const instructions={
  json:'Return a minified JSON array of objects.',
  toon:'Return TOON as a root table. Start with [N]{task,outcome,errors}: replacing N with the row count. Then one row per line with two leading spaces and comma-separated cells, no spaces after commas.'
}
export function outputPrompt(format,repair='') {
  return ['Project every record to task (string), outcome (pass or fail), errors (integer) in that order. Preserve row order and values. Return only the data, no code fence.',
    instructions[format],JSON.stringify(records),repair].filter(Boolean).join('\n')
}
export function grade(format,text) {
  let value
  try {
    value=format==='toon'?decode(text,{strict:true}):JSON.parse(text)
  } catch {return {status:'syntax'}}
  if(!Array.isArray(value) || value.length!==expected.length || !value.every(r=>
    r && typeof r==='object' && Object.keys(r).join(',')==='task,outcome,errors' &&
    typeof r.task==='string' && ['pass','fail'].includes(r.outcome) &&
    Number.isSafeInteger(r.errors) && r.errors>=0)) return {status:'schema'}
  return {status:isDeepStrictEqual(value,expected)?'pass':'semantic'}
}
