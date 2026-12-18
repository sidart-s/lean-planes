import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, rmSync, writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { join } from 'node:path'
import { outcomes } from '../hooks/lib.ts'
import { lintSpec } from '../scripts/spec.mjs'
import { loadTickets, validateTickets } from '../scripts/tickets.mjs'
import { grade } from '../scripts/grade.mjs'
import { candidates, sandbox, ticketsDir, write } from './m6/fixture.mjs'

test('partial successes never count as passed tasks', () => {
  const run = { branch: 'one', cwd: '/repo' }
  assert.deepEqual(outcomes([run], [{ ...run, level: 'partial', pass: true }]), ['ungraded'])
})
test('observable paths need both sides and open decisions need a default value', () => {
  const spec = readFileSync(new URL('./m6/SPEC.sample.md', import.meta.url), 'utf8')
  for (const bad of [spec.replace('total equals the entry', ''), spec.replace('reject with an error.', '')])
    assert.equal(lintSpec(bad).ok, false)
})
test('ticket file names must agree with their ids and empty graphs fail', () => {
  const tickets = loadTickets(ticketsDir)
  assert.equal(validateTickets([]).ok, false)
  const sb = sandbox(1)
  try {
    write(sb.repo, { 'T-099.md': readFileSync(join(ticketsDir, 'T-001.md'), 'utf8') })
    assert.equal(validateTickets(loadTickets(sb.repo)).ok, false)
    assert.equal(tickets.length, 2)
  } finally { rmSync(sb.root, {recursive:true, force:true}) }
})
function setup(t) {
  const sb = sandbox(1)
  t.after(() => rmSync(sb.root, {recursive:true, force:true}))
  write(sb.repo, candidates.find(c => c.slice === 1 && c.name === 'good').files)
  return { ...sb, worktree: sb.repo, reproducer: 'reproducer-T-001', suite: 'suite',
    heldout: ['heldout-T-001'], protect: ['./tests/fixtures/'], proveRed: true }
}
test('relative fixture paths protect tracked edits', t => {
  const o = setup(t)
  write(o.repo, {'tests/fixtures/golden.json':'{"version":1,"extra":true}\n'})
  assert.equal(grade(o).checks.fixtures_untouched, false)
})
test('missing reproducer on base cannot substitute for a red commit', t => {
  const o = setup(t)
  assert.equal(grade({...o, red:o.base}).checks.reproducer_red_before, false)
})
test('new red test files are checked for skips', t => {
  const o = setup(t)
  const f = 'tests/budget.test.mjs'
  write(o.repo, {[f]:readFileSync(join(o.repo,f),'utf8')+"\ntest.skip('ignored', () => {})\n"})
  const git = (...args) => execFileSync('git', args, {cwd:o.repo, encoding:'utf8'}).trim()
  git('add', f)
  git('-c','user.name=test','-c','user.email=test@example.org','commit','-qm','skip')
  assert(grade({...o,red:git('rev-parse','HEAD')}).findings.some(x=>x.code==='new-skip'))
})
test('a differently named copy of the reproducer is not a suite', t => {
  const o = setup(t)
  const cfg = JSON.parse(readFileSync(o.configPath))
  cfg.checks.suite = cfg.checks[o.reproducer]
  writeFileSync(o.configPath, JSON.stringify(cfg))
  assert.equal(grade(o).level, 'partial')
})


import { loadRunnerConfig, runCheck } from '../scripts/runner.mjs'
import { createHash } from 'node:crypto'

test('held-out paths must be pinned exactly, including spaces and inherited names', t => {
  const o = setup(t)
  const cfg = JSON.parse(readFileSync(o.configPath))
  const c = cfg.checks[o.heldout[0]]
  for (const name of ['constructor', 't001.heldout.mjs extra']) {
    c.argv = ['node', '--test', '${HELDOUT}/' + name]
    writeFileSync(o.configPath, JSON.stringify(cfg))
    assert.throws(() => loadRunnerConfig(o.configPath, o), /must be pinned/)
  }
})
test('held-out file changes during execution invalidate the result', t => {
  const o = setup(t)
  const code = "import {appendFileSync} from 'node:fs'; appendFileSync(import.meta.filename, ' ')"
  write(o.heldoutDir, {'case with spaces.mjs':code})
  const cfg = JSON.parse(readFileSync(o.configPath))
  cfg.checks.probe = {argv:['node','${HELDOUT}/case with spaces.mjs'], heldout:true,
    files:{'case with spaces.mjs':createHash('sha256').update(code).digest('hex')}}
  writeFileSync(o.configPath, JSON.stringify(cfg))
  const c = loadRunnerConfig(o.configPath, o).checks.get('probe')
  assert.equal(runCheck(c,o).status,'error')
})
