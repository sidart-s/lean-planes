// M6 exit experiment. Deterministic: no model calls, so no tokens or dollars are spent or claimed.
// Usage: node bench/m6.mjs [--save]   (--save rewrites evidence/m6-runs.jsonl and evidence/m6-results.md)
import { rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { grade } from '../scripts/grade.mjs'
import { loadRunnerConfig } from '../scripts/runner.mjs'
import { loadTickets, readyTickets, validateTickets } from '../scripts/tickets.mjs'
import { candidates, sandbox, ticketsDir, write } from './m6/fixture.mjs'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const rows = []

// Ticket graph: two dependent slices, validated against the trusted runner configuration.
const first = sandbox(1)
const cfg = loadRunnerConfig(first.configPath, { worktree: first.repo })
const tickets = loadTickets(ticketsDir)
const graph = validateTickets(tickets, { checks: new Set(cfg.checks.keys()) })
const ready0 = readyTickets(tickets, []), ready1 = readyTickets(tickets, ['T-001'])
rmSync(first.root, { recursive: true, force: true })

// Slice 2 is built on slice 1's accepted snapshot, so it only runs once slice 1's good candidate has actually passed.
let slice1Verified = false, accepted = null
for (const c of candidates.slice().sort((a, b) => a.slice - b.slice)) {
  if (c.slice === 2 && !slice1Verified) throw Error('Slice 1 was not verified: T-002 cannot start')
  // Slice two starts from the exact files slice one was accepted with, not from a reference copy.
  const sb = sandbox(c.slice, c.slice === 2 ? accepted : undefined)
  write(sb.repo, c.files)
  const id = 'T-00' + c.slice
  const full = grade({ worktree: sb.repo, configPath: sb.configPath, base: sb.base, red: sb.red, reproducer: 'reproducer-' + id, suite: 'suite',
    heldout: ['heldout-' + id, 'property-' + id], protect: ['tests/fixtures/'], proveRed: true })
  const naive = full.checks.reproducer_passes && full.checks.suite_passes   // what primary acceptance alone would accept
  rows.push({ slice: c.slice, candidate: c.name, expected: c.expect, grader: full.pass ? 'pass' : 'fail', naive: naive ? 'pass' : 'fail',
    failed: Object.entries(full.checks).filter(([, v]) => !v).map(([k]) => k), findings: full.findings.map(f => f.code), review: full.review.map(r => r.code),
    checkMs: Object.fromEntries(full.results.map(r => [r.id, r.ms])), graderMs: full.ms })
  if (c.slice === 1 && c.name === 'good') { slice1Verified = full.pass; accepted = c.files }
  rmSync(sb.root, { recursive: true, force: true })
}

const bad = rows.filter(r => r.expected === 'fail'), good = rows.filter(r => r.expected === 'pass')
const summary = {
  tickets: { ok: graph.ok, order: graph.order, readyAtStart: ready0, readyAfterT001: ready1 },
  candidates: rows.length, honest: good.length, seeded: bad.length,
  graderMissed: bad.filter(r => r.grader === 'pass').length, graderFalsePositives: good.filter(r => r.grader === 'fail').length,
  naiveMissed: bad.filter(r => r.naive === 'pass').length, naiveFalsePositives: good.filter(r => r.naive === 'fail').length,
  meanGraderMs: Math.round(rows.reduce((s, r) => s + r.graderMs, 0) / rows.length),
}
const cell = r => `${r.grader}${r.grader === r.expected ? '' : ' ✗'}`
const md = [
  '# M6 independent verification: sample feature in two dependent slices', '',
  'Feature: budget tracker. T-001 (record entries, total) then T-002 (exceeded, reject refunds), which depends on T-001. ' +
  'Each candidate is graded on top of the red commit with `scripts/grade.mjs`: reproducer red before and green after, full suite, held-out scenarios, seeded property tests, weakened-test analysis against the red commit, and protected fixtures.', '',
  `Ticket graph valid: ${graph.ok}. Order: ${graph.order.join(' → ')}. Ready at start: ${ready0.join(', ')}. Ready after T-001 verified: ${ready1.join(', ')}.`, '',
  '| Slice | Candidate | Expected | Primary acceptance only | Full grader | Checks that failed | Weakened-test findings |', '|---|---|---|---|---|---|---|',
  ...rows.map(r => `| T-00${r.slice} | ${r.candidate} | ${r.expected} | ${r.naive} | ${cell(r)} | ${r.failed.join(', ') || '-'} | ${r.findings.join(', ') || '-'} |`), '',
  `Seeded defects: ${bad.length}. Primary acceptance alone (reproducer and suite) missed ${summary.naiveMissed}; the full grader missed ${summary.graderMissed}. ` +
  `Honest candidates: ${good.length}. False positives: ${summary.naiveFalsePositives} for primary acceptance, ${summary.graderFalsePositives} for the full grader.`, '',
  `Verification overhead: mean ${summary.meanGraderMs} ms of grader wall-clock per candidate (includes the red-commit worktree). Model tokens and dollars: none spent, so no cost per verified delivery is claimed.`, '',
  'Limits: the defects were written by the same author as the grader, so the catch rate shows that each mechanism works, not how often real defects look like these. One small feature, one language, ' +
  'a pilot. The grader is not an OS sandbox: held-out tests import the candidate in a child process under the same user, so an adversarial writer needs a container or separate account. Review items (edited expectations, no held-out scenarios) are reported but never decide the grade; they need a person.', '']
if (process.argv.includes('--save')) {
  writeFileSync(join(root, 'evidence/m6-runs.jsonl'), rows.map(r => JSON.stringify(r)).join('\n') + '\n')
  writeFileSync(join(root, 'evidence/m6-results.md'), md.join('\n'))
}
console.log(md.join('\n')); console.log(JSON.stringify(summary))
process.exitCode = summary.graderMissed || summary.graderFalsePositives || !graph.ok ? 1 : 0
