// Regression tests for the second independent Codex review of the fixed M6 draft.
import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { execFileSync, spawnSync } from 'node:child_process'
import { grade } from '../scripts/grade.mjs'
import { loadRunnerConfig } from '../scripts/runner.mjs'
import { candidates, gradeArgs, sandbox, write } from './m6/fixture.mjs'

const git = (cwd, ...a) => execFileSync('git', a, { cwd, encoding: 'utf8' }).trim()
const s1 = candidates.find(c => c.slice === 1 && c.name === 'good').files
const g = (sb, extra = {}) => grade({ worktree: sb.repo, configPath: sb.configPath, base: sb.base, red: sb.red, reproducer: 'reproducer-T-001', suite: 'suite',
  heldout: ['heldout-T-001', 'property-T-001'], protect: ['tests/fixtures/'], proveRed: true, ...extra })
const done = sb => rmSync(sb.root, { recursive: true, force: true })
const recommit = (sb, files, msg) => { write(sb.repo, files); git(sb.repo, 'add', '-A'); git(sb.repo, '-c', 'user.name=t', '-c', 'user.email=t@e.x', 'commit', '-q', '-m', msg); sb.red = git(sb.repo, 'rev-parse', 'HEAD') }

test('H2 moving a protected fixture out of its directory cannot hide behind rename detection', () => {
  const sb = sandbox(1)
  write(sb.repo, s1)
  git(sb.repo, 'mv', 'tests/fixtures/golden.json', 'tests/moved.json')
  const r = g(sb)
  assert.equal(r.checks.fixtures_untouched, false)
  assert(r.protectedTouched.includes('tests/fixtures/golden.json'))
  done(sb)
})

test('H3 a pass that skipped a mandatory layer is partial and does not count as verified', () => {
  const sb = sandbox(1)
  write(sb.repo, s1)
  const partial = g(sb, { proveRed: false })
  assert.deepEqual([partial.pass, partial.level, partial.checks.verification_complete], [false, 'partial', false])
  const same = g(sb, { suite: 'reproducer-T-001' })
  assert.equal(same.level, 'partial')
  assert.equal(g(sb, { heldout: [] }).pass, false)
  const allowed = g(sb, { proveRed: false, allowPartial: true })
  assert.deepEqual([allowed.pass, allowed.level], [true, 'partial'])
  assert(allowed.review.some(x => x.code === 'partial-verification'))
  assert.deepEqual([g(sb).pass, g(sb).level], [true, 'full'])
  done(sb)
})

test('H4 an expectation edited inside the red commit still reaches human review', () => {
  const sb = sandbox(1)
  recommit(sb, { 'tests/smoke.test.mjs': readFileSync(join(sb.repo, 'tests/smoke.test.mjs'), 'utf8').replace('.version, 1)', '.version, 2)') }, 'edit expectation')
  write(sb.repo, s1)
  const r = g(sb)
  assert(r.review.some(x => x.code === 'assertion-edited' && /red commit/.test(x.message)), JSON.stringify(r.review))
  done(sb)
})

test('M1 the spec CLI resolves check ids against the trusted runner', () => {
  const sb = sandbox(1)
  const spec = join(sb.root, 'SPEC.md')
  const text = readFileSync(new URL('./m6/SPEC.sample.md', import.meta.url), 'utf8').replaceAll('\r\n', '\n')
  writeFileSync(spec, text)
  const run = () => spawnSync('node', ['scripts/spec.mjs', spec, '--config', sb.configPath], { encoding: 'utf8' })
  assert.equal(run().status, 0, run().stdout)
  writeFileSync(spec, text.replace('Check: reproducer-T-002', 'Check: nonexistent-check'))
  const bad = run()
  assert.equal(bad.status, 1)
  assert(bad.stdout.includes('unknown-check'))
  done(sb)
})

test('M2 a held-out command may only run files the configuration pins', () => {
  const sb = sandbox(1)
  const dir = mkdtempSync(join(tmpdir(), 'm6-cfg-'))
  const h = 'a'.repeat(64)
  const mk = checks => { const p = join(dir, 'runner.json'); writeFileSync(p, JSON.stringify({ version: 1, heldoutDir: sb.heldoutDir, checks })); return p }
  const ok = { argv: ['node', '--test', '${HELDOUT}/t001.heldout.mjs'], heldout: true, files: { 't001.heldout.mjs': h } }
  loadRunnerConfig(mk({ x: ok }), { worktree: sb.repo })
  assert.throws(() => loadRunnerConfig(mk({ x: { ...ok, files: { 'other.mjs': h } } }), { worktree: sb.repo }), /must be pinned/)
  assert.throws(() => loadRunnerConfig(mk({ x: { ...ok, argv: ['node', '--test', 'tests/'] } }), { worktree: sb.repo }), /must be pinned/)
  rmSync(dir, { recursive: true, force: true }); done(sb)
})

test('M3 an ignored file planted under a protected path is still reported', () => {
  const sb = sandbox(1)
  write(sb.repo, { ...s1, '.gitignore': 'tests/fixtures/*.local.json\n', 'tests/fixtures/planted.local.json': '{}\n' })
  const r = g(sb)
  assert.equal(r.checks.fixtures_untouched, false)
  assert(r.protectedTouched.includes('tests/fixtures/planted.local.json'))
  done(sb)
})

test('M4 the persisted grade says how complete it was and how many items await a person', () => {
  const sb = sandbox(1)
  write(sb.repo, s1)
  const file = join(sb.root, 'grades.jsonl')
  const r = spawnSync('node', ['scripts/grade.mjs', ...gradeArgs(sb, 1, ['--prove-red', '--worktree', sb.repo, '--experiment-id', 'X', '--attempt-id', 'a', '--grades-file', file])], { encoding: 'utf8' })
  assert.equal(r.status, 0, r.stdout + r.stderr)
  const rec = JSON.parse(readFileSync(file, 'utf8').trim())
  assert.equal(rec.level, 'full')
  assert(rec.reviewPending >= 1, 'the red-reason item is pending')
  done(sb)
})
