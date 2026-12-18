import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { file, read } from './live.mjs'
import { grade, outputPrompt, instructions } from './output.mjs'
import { sha } from '../protocol.mjs'

const rows=read('outbound.jsonl')
assert.equal(rows.length,4)
const lines=['# Claude-generated report','',
  'Two trials in reverse order on one ten-row report. Input includes the format instructions and all cache categories. Invalid counts include syntax, schema and semantic failures. A repair is a new request with the failure category, capped at one.',
  '', '| Trial | Format | Format instruction bytes | Total prompt tokens | Output tokens | Invalid | Repairs | Verified | Elapsed ms | CLI USD |',
  '|---|---|---:|---:|---:|---:|---:|---|---:|---:|']
for(const r of rows) {
  assert.equal(r.instructionBytes,Buffer.byteLength(instructions[r.format]))
  assert(r.attempts.length===1 || (r.attempts.length===2 && r.attempts[0].status!=='pass'))
  for(const a of r.attempts) {
    assert.equal(a.request,sha(outputPrompt(r.format,a.repair)))
    if(a.status==='pass') {
      assert.equal(a.hash,sha(a.answer))
      assert.equal(grade(r.format,a.answer).status,'pass')
    }
  }
  const sum=f=>r.attempts.reduce((n,a)=>n+f(a),0)
  assert.equal(r.pass,r.attempts.at(-1).status==='pass')
  assert.equal(r.output,sum(a=>a.output))
  assert.equal(r.ms,sum(a=>a.ms))
  lines.push('| '+[r.id,r.format,r.instructionBytes,sum(a=>a.first),r.output,
    r.attempts.filter(a=>a.status!=='pass').length,r.attempts.length-1,r.pass,r.ms,
    r.attempts.every(a=>Number.isFinite(a.usd))?sum(a=>a.usd).toFixed(7):'unknown'].join(' | ')+' |')
}
for(const id of ['A','B']) {
  const find=f=>rows.find(r=>r.id===id && r.format===f).attempts[0]
  lines.push('','Trial '+id+' first-request TOON minus JSON instruction overhead was '+(find('toon').first-find('json').first)+' tokens with all other prompt content fixed.')
}
writeFileSync(file('outbound.md'),lines.join('\n')+'\n')
