import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { file, read } from './live.mjs'
import { ids, summary, tool } from './adapter.mjs'
const rows=read('transport.jsonl')
assert.equal(rows.length,ids.length*5)
const lines=['# Local vs optional MCP','',
  'The same answer and selected lossless payload were required on both paths. The MCP arm must retrieve the exact result once. The local arm receives it inline. All input includes uncached, written and read tokens across turns.',
  '', '| Fixture | Format | Delivery | Verified | Turns | All input | Output | Elapsed ms | CLI USD |',
  '|---|---|---|---|---:|---:|---:|---:|---:|']
const costs=[]
for(const id of ids) {
  const get=mode=>rows.find(r=>r.id===id && r.format===mode)
  const direct=get('local'), mcp=get('mcp'), loaded=get('defined'), empty=get('empty'), arg=get('argument')
  const p=summary(id)
  for(const r of [direct,mcp,loaded,empty,arg]) {
    assert.equal(r.codec,p.format)
    assert.equal(r.resultBytes,Buffer.byteLength(p.text))
    assert.deepEqual(r.tools,[mcp,loaded].includes(r)?['mcp__lean__summary']:[])
    assert.equal(r.definitionBytes,[mcp,loaded].includes(r)?Buffer.byteLength(JSON.stringify(tool)):0)
    assert.equal(r.input+r.write+r.read,r.contexts.reduce((a,b)=>a+b,0))
    assert.equal(r.errors,0)
  }
  assert.equal(direct.request,loaded.request)
  assert.equal(mcp.request,empty.request)
  assert.equal(mcp.argumentsBytes,Buffer.byteLength(JSON.stringify({fixture:id})))
  assert.equal(mcp.calls,1)
  assert.equal(loaded.calls+direct.calls+empty.calls+arg.calls,0)
  for (const r of [direct,mcp])
    lines.push('| '+[id,r.codec,r.format,r.pass,r.turns,r.input+r.write+r.read,r.output,r.ms,r.usd?.toFixed(7)??'unknown'].join(' | ')+' |')
  costs.push([id,mcp.definitionBytes,loaded.first-direct.first,mcp.argumentsBytes,arg.first-empty.first,
    mcp.resultBytes,direct.first-empty.first,mcp.contexts[1]-mcp.contexts[0],mcp.turns-direct.turns])
}
lines.push('','## Matched controls','',
  '| Fixture | Definition bytes | Tool enabled Δ | Args bytes | Args Δ | Result bytes | Result Δ | Context growth after call | Extra turns |',
  '|---|---:|---:|---:|---:|---:|---:|---:|---:|')
for(const row of costs) lines.push('| '+row.join(' | ')+' |')
lines.push('', 'Deltas are token estimates from otherwise matched first requests. Tool enabled compares an inline answer with and without the MCP server, including any client-added tool instructions. Args and result compare the serialized JSON argument or the exact returned text against an empty slot with no tools. Context growth measures the second request minus the first, including the tool call, result and message framing. These overlapping quantities must not be added to the CLI totals.',
  '', 'Only static Lean Planes fixture traffic was exposed. Two one-call tasks do not establish performance for other tools or amortization across longer sessions.')
writeFileSync(file('transport.md'),lines.join('\n')+'\n')
