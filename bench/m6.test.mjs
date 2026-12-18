import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { lintSpec } from '../scripts/spec.mjs'

const sample = readFileSync(new URL('./m6/SPEC.sample.md', import.meta.url), 'utf8').replaceAll('\r\n', '\n')
const codes = r => r.errors.map(e => e.code)

test('M6.1 a complete spec with glossary, decisions and a working-path slice is accepted', () => {
  const r = lintSpec(sample)
  assert.deepEqual(r.errors, [])
  assert.equal(r.ok, true)
  assert.deepEqual(r.slices.map(s => s.id), ['S1', 'S2'])
  assert.deepEqual(r.openQuestions.map(d => d.id), ['D1'])
})
test('M6.1 missing sections, duplicate glossary terms and empty glossaries are rejected', () => {
  assert(codes(lintSpec(sample.replace(/## Glossary[\s\S]*?(?=## Interfaces)/, ''))).includes('missing-section'))
  assert(codes(lintSpec(sample.replace('- Entry:', '- budget:'))).includes('duplicate-term'))
  assert(codes(lintSpec(sample.replace(/- Budget:.*\n- Entry:.*\n- Exceeded:.*\n/, ''))).includes('empty-glossary'))
})
test('M6.1 only questions that affect acceptance or design may stay open, and at most seven', () => {
  assert(codes(lintSpec(sample.replace('[assumed]', '[nice-to-know]'))).includes('bad-decision-tag'))
  assert(codes(lintSpec(sample.replace('Should a refund (negative entry) be allowed?', 'Allow refunds.'))).includes('question-needs-mark'))
  const many = Array.from({ length: 8 }, (_, i) => `- D${i + 4} [design]: Option ${i}? Default: a`).join('\n')
  assert(codes(lintSpec(sample.replace('- D3', many + '\n- D3'))).includes('too-many-questions'))
  assert(codes(lintSpec(sample.replace('- D2 [assumed]', '- D1 [assumed]'))).includes('duplicate-decision'))
})
test('M6.1 slice one is the working path, slices are observable and dependencies point backwards', () => {
  assert(codes(lintSpec(sample.replace(' [working path]', ''))).includes('no-working-path'))
  assert(codes(lintSpec(sample.replace('S1 [working path] Depends on: none', 'S1 [working path] Depends on: S2'))).includes('bad-dependency'))
  assert(codes(lintSpec(sample.replace('S2 Depends on: S1', 'S2 Depends on: S9'))).includes('bad-dependency'))
  assert(codes(lintSpec(sample.replace(/Path: create a budget.*? \| Check/, 'Path: build the data layer | Check'))).includes('slice-not-observable'))
  assert(codes(lintSpec(sample.replace('| Check: reproducer-T-002', ''))).includes('slice-no-check'))
  assert(codes(lintSpec(sample.replace('| Check: reproducer-T-001', '| Blocked by: D1 | Check: reproducer-T-001'))).includes('working-path-blocked'))
})

// ---- M6.2 structured tickets, graph validation, trusted runner config ----
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { parseTicket, validateTickets, readyTickets } from '../scripts/tickets.mjs'
import { loadRunnerConfig } from '../scripts/runner.mjs'
import { preflight } from '../scripts/ticket.mjs'

const make = (id, over = {}) => {
  const f = {
    'Depends on': 'none', 'Parallel-safe': 'yes', Scope: 'small', Risk: 'low',
    'Files likely touched': `src/${id.toLowerCase()}.mjs`, Hypothesis: 'The helper is missing',
    'Expected behavior': 'add(1,2) -> 3', 'Negative case': 'add("a",2) -> throws TypeError',
    'Failing test to write first': `tests/${id.toLowerCase()}.test.mjs`, Verify: `reproducer-${id}, suite`, ...over }
  return `# ${id}: Add numbers\n` + Object.entries(f).map(([k, v]) => v === null ? '' : `${k}: ${v}`).filter(Boolean).join('\n') +
    '\nDone when:\n  - Both checks pass\n  - Task-specific check: held-out sums match\n'
}
const checks = new Set(['suite', 'reproducer-T-001', 'reproducer-T-002', 'reproducer-T-003', 'heldout-T-001'])
const list = (...t) => t.map(parseTicket)

test('M6.2 a structured ticket parses and still passes the existing routing preflight', () => {
  const t = parseTicket(make('T-001'))
  assert.deepEqual(t.errors, [])
  assert.equal(t.id, 'T-001')
  assert.deepEqual(t.verify, ['reproducer-T-001', 'suite'])
  assert.deepEqual(t.files, ['src/t-001.mjs'])
  assert.equal(t.criteria.length, 2)
  assert.equal(preflight(make('T-001')).ticket.risk, 'low')
})
test('M6.2 every required field must be present exactly once', () => {
  for (const field of ['Depends on', 'Parallel-safe', 'Scope', 'Risk', 'Files likely touched', 'Hypothesis',
    'Expected behavior', 'Negative case', 'Failing test to write first', 'Verify'])
    assert(parseTicket(make('T-001', { [field]: null })).errors.some(e => e.code === 'missing-field' && e.message.includes(field)), field)
  assert(parseTicket(make('T-001') + 'Scope: broad\n').errors.some(e => e.code === 'duplicate-field'))
  assert(parseTicket(make('T-001').replace(/Done when:[\s\S]*/, 'Done when:\n')).errors.some(e => e.code === 'no-criteria'))
  assert(parseTicket('no heading').errors.some(e => e.code === 'bad-title'))
})
test('M6.2 ids are unique even when written differently, and dependencies must exist', () => {
  const dup = validateTickets(list(make('T-001'), make('T-1')), { checks })
  assert(dup.errors.some(e => e.code === 'duplicate-id'))
  const missing = validateTickets(list(make('T-001', { 'Depends on': 'T-009' })), { checks })
  assert(missing.errors.some(e => e.code === 'unknown-dependency'))
  const self = validateTickets(list(make('T-001', { 'Depends on': 'T-001' })), { checks })
  assert(self.errors.some(e => e.code === 'cycle'))
})
test('M6.2 cycles are rejected and reported as a path, acyclic graphs get a stable order', () => {
  const cyc = validateTickets(list(make('T-001', { 'Depends on': 'T-003' }), make('T-002', { 'Depends on': 'T-001' }),
    make('T-003', { 'Depends on': 'T-002' })), { checks })
  const e = cyc.errors.find(x => x.code === 'cycle')
  assert(e && /T-001 -> T-003 -> T-002 -> T-001|T-001 -> T-002 -> T-003 -> T-001/.test(e.message), JSON.stringify(cyc.errors))
  assert.deepEqual(cyc.order, [])
  const ok = validateTickets(list(make('T-003', { 'Depends on': 'T-001, T-002' }), make('T-002', { 'Depends on': 'T-001', 'Files likely touched': 'src/b.mjs' }),
    make('T-001', { 'Files likely touched': 'src/a.mjs' })), { checks })
  assert.deepEqual(ok.errors, [])
  assert.deepEqual(ok.order, ['T-001', 'T-002', 'T-003'])
  assert.deepEqual(readyTickets(list(make('T-001'), make('T-002', { 'Depends on': 'T-001' })), []), ['T-001'])
  assert.deepEqual(readyTickets(list(make('T-001'), make('T-002', { 'Depends on': 'T-001' })), ['T-001']), ['T-002'])
})
test('M6.2 verification names must be trusted check ids, never commands', () => {
  assert(validateTickets(list(make('T-001', { Verify: 'reproducer-T-001, nope' })), { checks }).errors.some(e => e.code === 'unknown-check'))
  for (const cmd of ['npm test', 'rm -rf /', 'suite; calc', '$(whoami)'])
    assert(validateTickets(list(make('T-001', { Verify: cmd })), { checks }).errors.some(e => e.code === 'bad-check-id'), cmd)
})
test('M6.2 unsafe paths and unsound parallel claims are rejected', () => {
  for (const p of ['../outside.mjs', '/etc/passwd', 'C:/x.mjs', '.env', 'src/a.mjs, src/a.mjs'])
    assert(parseTicket(make('T-001', { 'Files likely touched': p })).errors.some(e => e.code === 'bad-path'), p)
  const shared = validateTickets(list(make('T-001', { 'Files likely touched': 'src/a.mjs' }), make('T-002', { 'Files likely touched': 'src/a.mjs' })), { checks })
  assert(shared.errors.some(e => e.code === 'unsafe-parallel'))
  const ordered = validateTickets(list(make('T-001', { 'Files likely touched': 'src/a.mjs' }), make('T-002', { 'Depends on': 'T-001', 'Files likely touched': 'src/a.mjs' })), { checks })
  assert.deepEqual(ordered.errors, [])
})

const tmp = () => mkdtempSync(join(tmpdir(), 'm6-'))
const cfg = (dir, body) => { const p = join(dir, 'runner.json'); writeFileSync(p, JSON.stringify(body)); return p }
test('M6.2 trusted runner config accepts argv checks only, outside the worktree', () => {
  const wt = tmp(), trusted = tmp()
  const good = { version: 1, checks: { suite: { argv: ['node', '--test', 'tests/'], timeoutMs: 5000 } } }
  const c = loadRunnerConfig(cfg(trusted, good), { worktree: wt })
  assert.deepEqual([...c.checks.keys()], ['suite'])
  assert.throws(() => loadRunnerConfig(cfg(wt, good), { worktree: wt }), /inside the working tree/)
  mkdirSync(join(wt, 'sub'))
  assert.throws(() => loadRunnerConfig(cfg(join(wt, 'sub'), good), { worktree: wt }), /inside the working tree/)
  for (const bad of [
    { argv: 'node --test' }, { argv: [] }, { argv: ['bash', '-c', 'x'] }, { argv: ['cmd', '/c', 'x'] }, { argv: ['powershell', '-c', 'x'] },
    { argv: ['node', 1] }, { argv: ['node'], timeoutMs: 0 }, { argv: ['node'], timeoutMs: 9e9 }, { argv: ['node'], shell: true }])
    assert.throws(() => loadRunnerConfig(cfg(trusted, { version: 1, checks: { suite: bad } }), { worktree: wt }), /./, JSON.stringify(bad))
  assert.throws(() => loadRunnerConfig(cfg(trusted, { version: 2, checks: {} }), { worktree: wt }), /version/)
  assert.throws(() => loadRunnerConfig(cfg(trusted, { version: 1, checks: { 'Bad Id': { argv: ['node'] } } }), { worktree: wt }), /check id/)
})
