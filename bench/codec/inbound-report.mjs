import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { read,file } from './live.mjs'
import { encode } from '@toon-format/toon'
import { sha } from '../protocol.mjs'
import { fixtures,records,plain,question } from './fixtures.mjs'
import { measureKey,model,packet,unpack } from './codec.ts'

const rows=read('inbound.jsonl')
assert.equal(rows.length,fixtures.length*3)
const lines=['# Inbound question trials','',
  'Each cell shows exact answer verification and first-request tokens, including system context, task and payload. Only paired differences are meaningful. All runs used no tools. Plain text is a display control.',
  '', '| Class | JSON | TOON | Plain | TOON minus JSON | Selected lossless format |','|---|---|---|---|---:|---|']
const cell=r=>(r.pass?'pass':'fail')+' · '+r.first
for (const {id,data} of fixtures) {
  const key=measureKey(data)
  const group=['json','toon','plain'].map(format=>rows.find(r=>r.id===id && r.format===format))
  for (const r of group) {
    const payload={json:JSON.stringify,toon:encode,plain}[r.format](data)
    assert.equal(r.request,sha(question(fixtures.find(c=>c.id===id),payload)))
    assert.equal(r.key,key)
    assert.equal(r.model,model)
    assert.equal(r.tools.length,0)
    assert.equal(r.turns,1)
    assert.equal(r.first,r.input+r.read+r.write)
  }
  const [json,toon]=group
  const proof={key,model,json:json.first,toon:toon.first,verified:json.pass && toon.pass}
  const p=packet(data===records?'runs':'data',data,proof)
  assert.deepEqual(unpack(p),data)
  lines.push('| '+[id,...group.map(cell),toon.first-json.first,p.format].join(' | ')+' |')
}
lines.push('','Require strict round-trip fidelity and exact answers on both machine formats. The selector only considers the measured uniform run projection. Single observations do not establish performance on other tasks.')
writeFileSync(file('inbound.md'),lines.join('\n')+'\n')
