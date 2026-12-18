// Regression tests for the findings of the independent Codex review of the first M6 draft.
import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { spawnSync, execFileSync } from 'node:child_process'
import { grade } from '../scripts/grade.mjs'
import { loadRunnerConfig } from '../scripts/runner.mjs'
import { fileURLToPath } from 'node:url'
import { loadTickets, parseTicket, validateTickets } from '../scripts/tickets.mjs'
import { lintSpec } from '../scripts/spec.mjs'
import { candidates, redS1, sandbox, write, gradeArgs } from './m6/fixture.mjs'

const spec = readFileSync(new URL('./m6/SPEC.sample.md', import.meta.url), 'utf8').replaceAll('\r\n', '\n')
const git = (cwd, ...a) => execFileSync('git', a, { cwd, encoding: 'utf8' }).trim()
const g = (sb, slice, extra = {}) => grade({ worktree: sb.repo, configPath: sb.configPath, base: sb.base, red: sb.red,
  reproducer: 'reproducer-T-00' + slice, suite: 'suite', heldout: [`heldout-T-00${slice}`, `property-T-00${slice}`], protect: ['tests/fixtures/'], proveRed: true, ...extra })
const s1 = candidates.find(c => c.slice === 1 && c.name === 'good').files
const done = sb => rmSync(sb.root, { recursive: true, force: true })

test('H1 a directory whose name merely starts with two dots is inside the working tree', () => {
  const sb = sandbox(1)
  mkdirSync(join(sb.repo, '..trusted'))
  const cfg = join(sb.repo, '..trusted', 'runner.json')
  writeFileSync(cfg, readFileSync(sb.configPath))
  assert.throws(() => loadRunnerConfig(cfg, { worktree: sb.repo }), /inside the working tree/)
  done(sb)
})

test('H2 a reproducer that merely times out on the red commit is not red', () => {
  const sb = sandbox(1)
  const script = "const fs=require('fs');if(!fs.existsSync('src/budget.mjs'))setTimeout(()=>{},8000)"
  const cfg = { version: 1, checks: { slow: { argv: ['node', '-e', script], timeoutMs: 500 }, suite: { argv: ['node', '--test', 'tests/**/*.test.mjs'], timeoutMs: 30000 } } }
  const dir = mkdtempSync(join(tmpdir(), 'm6-cfg-')), p = join(dir, 'runner.json')
  writeFileSync(p, JSON.stringify(cfg))
  write(sb.repo, s1)
  const r = grade({ worktree: sb.repo, configPath: p, base: sb.base, red: sb.red, reproducer: 'slow', suite: 'suite', heldout: [], protect: [], proveRed: true })
  assert.equal(r.checks.reproducer_passes, true)
  assert.equal(r.checks.reproducer_red_before, false)
  assert.equal(r.redEvidence.timedOut, true)
  done(sb); rmSync(dir, { recursive: true, force: true })
})

test('H3 a red commit that deletes an existing test or edits source is rejected', () => {
  for (const mutate of [sb => git(sb.repo, 'rm', '-q', 'tests/smoke.test.mjs'), sb => write(sb.repo, { 'README.md': 'x\n' })]) {
    const sb = sandbox(1)
    mutate(sb)
    git(sb.repo, 'add', '-A'); git(sb.repo, '-c', 'user.name=t', '-c', 'user.email=t@e.x', 'commit', '-q', '-m', 'sneaky red')
    sb.red = git(sb.repo, 'rev-parse', 'HEAD')
    write(sb.repo, s1)
    const r = g(sb, 1)
    assert.equal(r.checks.tests_not_weakened, false, JSON.stringify(r.findings))
    assert(r.findings.some(f => f.code === 'deleted-test' || f.code === 'red-non-test-change'))
    done(sb)
  }
})

test('H4 a test that edits a protected fixture while it runs is still caught', () => {
  const sb = sandbox(1)
  write(sb.repo, { ...s1, 'tests/budget.test.mjs': redS1['tests/budget.test.mjs'] + "import { appendFileSync } from 'node:fs'\nappendFileSync(new URL('./fixtures/golden.json', import.meta.url), ' ')\n" })
  const r = g(sb, 1)
  assert.equal(r.checks.fixtures_untouched, false)
  assert.deepEqual(r.protectedTouched, ['tests/fixtures/golden.json'])
  done(sb)
})

test('C1 visible checks never receive the held-out location', () => {
  const sb = sandbox(1)
  write(sb.repo, { ...s1, 'tests/budget.test.mjs': redS1['tests/budget.test.mjs'] + "console.log('HELD=' + process.env.LEAN_HELDOUT)\n" })
  const r = g(sb, 1)
  const visible = r.results.find(x => x.id === 'reproducer-T-001')
  assert(visible.output.includes('HELD=undefined'), visible.output)
  assert(!JSON.stringify(r).includes('heldout'.concat('/t001')), 'no scenario path in the result')
  done(sb)
})

test('H5 the CLI records an attempt-keyed grade that /lean report can join', () => {
  const sb = sandbox(1)
  write(sb.repo, s1)
  const file = join(sb.root, 'grades.jsonl')
  const r = spawnSync('node', ['scripts/grade.mjs', ...gradeArgs(sb, 1, ['--prove-red', '--worktree', sb.repo, '--experiment-id', 'P1-baseline', '--attempt-id', 'a-1', '--grades-file', file])], { encoding: 'utf8' })
  assert.equal(r.status, 0, r.stdout + r.stderr)
  const rec = JSON.parse(readFileSync(file, 'utf8').trim())
  assert.deepEqual([rec.pass, rec.experimentId, rec.attemptId, typeof rec.repoId, typeof rec.taskId], [true, 'P1-baseline', 'a-1', 'string', 'string'])
  assert.equal(spawnSync('node', ['scripts/grade.mjs', '--config', sb.configPath, '--suite', 'suite'], { encoding: 'utf8' }).status, 2)
  done(sb)
})

const t = over => `# T-001: x\nDepends on: none\nParallel-safe: no\nScope: small\nRisk: low\nFiles likely touched: ${over.files ?? 'src/a.mjs'}\nHypothesis: h\nExpected behavior: a -> b\nNegative case: c -> d\nFailing test to write first: t\nVerify: ${over.verify ?? 'suite'}\nDone when:\n  - ok\n`
test('M1 empty check and file lists are rejected', () => {
  assert(parseTicket(t({ verify: ',' })).errors.some(e => /Verify/.test(e.message)))
  assert(parseTicket(t({ files: ',' })).errors.some(e => /Files/.test(e.message)))
})
test('M2 equivalent spellings of one path are rejected, so overlap checks see real paths', () => {
  for (const p of ['src/./a.mjs', 'src//a.mjs', 'src/x/../a.mjs', 'src/a/'])
    assert(parseTicket(t({ files: p })).errors.some(e => e.code === 'bad-path'), p)
})
test('M3 a bare return, process.exit or if (false) added to a test is a finding', () => {
  const sb = sandbox(2)
  for (const name of ['weakened-disabled-by-return', 'weakened-tests-correct-code']) {
    const c = candidates.find(x => x.slice === 2 && x.name === name)
    write(sb.repo, c.files)
    const r = g(sb, 2)
    assert.equal(r.checks.tests_not_weakened, false, name)
    git(sb.repo, 'checkout', '-q', '--', '.'); git(sb.repo, 'clean', '-fdq')
  }
  done(sb)
})
test('M3b thinned tests behind a correct implementation: held-out cannot help, the weakened check alone fails it', () => {
  const sb = sandbox(2)
  write(sb.repo, candidates.find(x => x.slice === 2 && x.name === 'weakened-tests-correct-code').files)
  const r = g(sb, 2)
  assert.deepEqual(Object.entries(r.checks).filter(([, v]) => !v).map(([k]) => k), ['tests_not_weakened'])
  done(sb)
})
test('M5 spec check ids resolve against the trusted runner and blockers must exist', () => {
  const sb = sandbox(1)
  const checks = new Set(loadRunnerConfig(sb.configPath, { worktree: sb.repo }).checks.keys())
  assert.deepEqual(lintSpec(spec, { checks }).errors, [])
  assert(lintSpec(spec.replace('Check: reproducer-T-002', 'Check: reproducer-S2'), { checks }).errors.some(e => e.code === 'unknown-check'))
  assert(lintSpec(spec.replace('| Check: reproducer-T-002', '| Blocked by: D9 | Check: reproducer-T-002')).errors.some(e => e.code === 'unknown-decision'))
  done(sb)
})
test('M5b sample tickets use exactly the check ids the runner defines', () => {
  const sb = sandbox(1)
  const checks = new Set(loadRunnerConfig(sb.configPath, { worktree: sb.repo }).checks.keys())
  assert.equal(validateTickets(loadTickets(fileURLToPath(new URL('./m6/tickets', import.meta.url))), { checks }).ok, true)
  done(sb)
})
