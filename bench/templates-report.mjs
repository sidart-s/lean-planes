import { artifact } from './artifacts.mjs'
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { tasks, template } from './prompts.mjs'
import { source } from './verify.mjs'
import { sha } from './protocol.mjs'
const rows=readFileSync(artifact('prompts.jsonl'),'utf8').trim().split('\n').map(JSON.parse)
assert.equal(rows.length,6)
const lines=['# Task-specific prompt trials','',
  'For each pair the request, source, tools, policy and acceptance check are identical. Full provides the guidance for all three tasks. Targeted includes only the matching guidance. Review has only Read access. These are single observations using Sonnet 5.5 at low effort without plugin injection.', '',
  '| Task | Prompt | Characters | Outcome | Input | Output | 5m writes | 1h writes | Cache reads | CLI estimate | Seconds |',
  '|---|---|---:|---|---:|---:|---:|---:|---:|---:|---:|']
for (const [kind,c] of Object.entries(tasks)) {
  for(const variant of ['full','targeted']) {
    const r=rows.find(r=>r.id===c.id && r.variant===variant)
    const prompt=template(kind,c.request,variant==='full')
    assert.equal(r.snapshot,sha(source(c)))
    assert.equal(r.model,'claude-sonnet-5-5')
    assert.equal(r.runs.length,1)
    const run=r.runs[0]
    assert.deepEqual(run.prompts,[sha(prompt)])
    assert.equal(r.patch===r.snapshot,kind==='review')
    const u=run.usage
    lines.push('| '+[kind,variant,prompt.length,r.outcome,u?.input,u?.output,u?.short,u?.long,u?.read,
      run.results[0]?.toFixed(6),(run.elapsedMs/1000).toFixed(1)].map(v=>v??'unknown').join(' | ')+' |')
  }
}
lines.push('', 'Input is uncached input. Token categories use visible assistant message counters. CLI estimates can include additional usage. The bug and feature predicates test behavior. Review checks the exact defective line, wrong ordering and a proposed correction with a textual rubric. No general review accuracy claim follows.')
writeFileSync(artifact('prompts.md'),lines.join('\n')+'\n')
