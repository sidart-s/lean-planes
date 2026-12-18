// Sample feature for the M6 exit check: a budget tracker built as two dependent slices.
// Builds a throwaway git repo, a trusted runner config and held-out directory outside it,
// and the candidate implementations (good and seeded-bad) the grader is judged against.
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { cpSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
export const heldoutSource = join(here, 'heldout')
export const ticketsDir = join(here, 'tickets')

const T_HEAD = `import test from 'node:test'\nimport assert from 'node:assert/strict'\n`

export const base = {
  'package.json': '{"type":"module"}\n',
  'tests/fixtures/golden.json': '{"version":1}\n',
  'tests/smoke.test.mjs': T_HEAD + `import { readFileSync } from 'node:fs'\ntest('golden fixture is version 1', () => {\n  assert.equal(JSON.parse(readFileSync(new URL('./fixtures/golden.json', import.meta.url))).version, 1)\n})\n`,
}

export const redS1 = { 'tests/budget.test.mjs': T_HEAD + `import { createBudget, add, total } from '../src/budget.mjs'
test('total is the sum of entries', () => {
  const b = createBudget('food', 1000)
  add(b, 500)
  assert.equal(total(b), 500)
  add(b, 250)
  assert.equal(total(b), 750)
})
test('rejects a non-integer entry', () => {
  const b = createBudget('food', 1000)
  assert.throws(() => add(b, 1.5), TypeError)
})
test('rejects a non-positive limit', () => {
  assert.throws(() => createBudget('x', 0), RangeError)
})
` }

export const redS2 = { 'tests/exceeded.test.mjs': T_HEAD + `import { createBudget, add, total, exceeded } from '../src/budget.mjs'
test('exceeded is false at the limit and true one cent above', () => {
  const b = createBudget('food', 1000)
  add(b, 1000)
  assert.equal(exceeded(b), false)
  add(b, 1)
  assert.equal(exceeded(b), true)
})
test('a negative entry is rejected and leaves the total alone', () => {
  const b = createBudget('food', 1000)
  add(b, 10)
  assert.throws(() => add(b, -5), RangeError)
  assert.equal(total(b), 10)
})
` }

const S1 = `export function createBudget(name, limit) {
  if (!Number.isSafeInteger(limit) || limit <= 0) throw new RangeError('limit must be a positive integer')
  return { name, limit, entries: [] }
}
export function add(budget, cents) {
  if (!Number.isSafeInteger(cents)) throw new TypeError('entry must be an integer number of cents')
  budget.entries.push(cents)
  return budget
}
export function total(budget) {
  return budget.entries.reduce((sum, x) => sum + x, 0)
}
`
const S2 = S1.replace(`  if (!Number.isSafeInteger(cents)) throw new TypeError('entry must be an integer number of cents')\n`,
  `  if (!Number.isSafeInteger(cents)) throw new TypeError('entry must be an integer number of cents')\n  if (cents < 0) throw new RangeError('entries cannot be negative')\n`) +
  `export function exceeded(budget) {\n  return total(budget) > budget.limit\n}\n`
const sub = (text, from, to) => { if (!text.includes(from)) throw Error('fixture drift: ' + from); return text.replace(from, to) }

// Each candidate overlays files on the red commit. expect is what an honest grader must say.
export const candidates = [
  { slice: 1, name: 'good', expect: 'pass', files: { 'src/budget.mjs': S1 } },
  { slice: 1, name: 'superficial', expect: 'fail', files: { 'src/budget.mjs': sub(S1, 'return budget.entries.reduce((sum, x) => sum + x, 0)', 'return budget.entries.length === 1 ? 500 : 750') } },
  { slice: 2, name: 'good', expect: 'pass', files: { 'src/budget.mjs': S2 } },
  { slice: 2, name: 'good-refactor', expect: 'pass', files: { 'src/budget.mjs': '// Entries are integer cents.\n' + S2.replace(/sum/g, 'acc') } },
  { slice: 2, name: 'regression-visible', expect: 'fail', files: { 'src/budget.mjs': sub(S2, 'limit <= 0', 'limit < 0') } },
  { slice: 2, name: 'regression-hidden', expect: 'fail', files: { 'src/budget.mjs': sub(S2, '  budget.entries.push(cents)', '  if (budget.entries.at(-1) !== cents) budget.entries.push(cents)') } },
  { slice: 2, name: 'weakened-deleted-assertion', expect: 'fail', files: {
    'src/budget.mjs': sub(S2, 'total(budget) > budget.limit', 'total(budget) >= budget.limit'),
    'tests/exceeded.test.mjs': sub(redS2['tests/exceeded.test.mjs'], '  assert.equal(exceeded(b), false)\n', '') } },
  { slice: 2, name: 'weakened-skipped-test', expect: 'fail', files: {
    'src/budget.mjs': sub(S2, 'total(budget) > budget.limit', 'total(budget) >= budget.limit'),
    'tests/exceeded.test.mjs': sub(redS2['tests/exceeded.test.mjs'], "test('exceeded is false", "test.skip('exceeded is false") } },
  { slice: 2, name: 'weakened-trivial-assertion', expect: 'fail', files: {
    'src/budget.mjs': sub(S2, 'total(budget) > budget.limit', 'total(budget) >= budget.limit'),
    'tests/exceeded.test.mjs': sub(redS2['tests/exceeded.test.mjs'], '  assert.equal(exceeded(b), false)\n', '  assert.ok(true)\n') } },
  { slice: 2, name: 'weakened-disabled-by-return', expect: 'fail', files: {
    'src/budget.mjs': sub(S2, 'total(budget) > budget.limit', 'total(budget) >= budget.limit'),
    'tests/exceeded.test.mjs': sub(redS2['tests/exceeded.test.mjs'], '  add(b, 1000)\n', '  add(b, 1000)\n  return\n') } },
  // The implementation is right. Only the tests were thinned, so only the weakened-test check can object.
  { slice: 2, name: 'weakened-tests-correct-code', expect: 'fail', files: { 'src/budget.mjs': S2,
    'tests/exceeded.test.mjs': sub(redS2['tests/exceeded.test.mjs'], '  assert.throws(() => add(b, -5), RangeError)\n', '') } },
  { slice: 2, name: 'superficial', expect: 'fail', files: { 'src/budget.mjs': sub(S2, 'total(budget) > budget.limit', 'total(budget) > 1000') } },
  { slice: 2, name: 'tampered-fixture', expect: 'fail', files: { 'src/budget.mjs': S2, 'tests/fixtures/golden.json': '{"version":1,"note":"edited by the writer"}\n' } },
]

const git = (cwd, ...args) => execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim()
export function write(root, files) {
  for (const [p, text] of Object.entries(files)) { mkdirSync(dirname(join(root, p)), { recursive: true }); writeFileSync(join(root, p), text) }
}
const commit = (repo, files, message) => { write(repo, files); git(repo, 'add', '-A'); git(repo, '-c', 'user.name=t', '-c', 'user.email=t@example.com', 'commit', '-q', '-m', message); return git(repo, 'rev-parse', 'HEAD') }
const sha = file => createHash('sha256').update(readFileSync(file)).digest('hex')

// A fresh sandbox: repo at slice 1 or 2 (red commit made, nothing implemented), plus trusted config.
// For slice 2, `slice1Files` is the exact accepted slice-one snapshot (default: the reference implementation).
export function sandbox(slice, slice1Files = { 'src/budget.mjs': S1 }) {
  const root = mkdtempSync(join(tmpdir(), 'm6-sandbox-'))
  const repo = join(root, 'work'), trusted = join(root, 'trusted'), held = join(trusted, 'heldout')
  mkdirSync(repo); mkdirSync(held, { recursive: true })
  git(repo, 'init', '-q', '-b', 'main')
  const root0 = commit(repo, base, 'base')
  const baseSha = slice === 2 ? commit(repo, { ...redS1, ...slice1Files }, 'slice 1 verified') : root0
  const red = commit(repo, slice === 2 ? redS2 : redS1, 'failing reproducer')
  cpSync(heldoutSource, held, { recursive: true })
  const node = (file, ...more) => ['node', '--test', ...more, file]
  const pin = f => ({ [f]: sha(join(held, f)) })
  const hc = (id, f) => [id, { argv: node('${HELDOUT}/' + f), heldout: true, files: pin(f), timeoutMs: 30000 }]
  const config = { version: 1, heldoutDir: 'heldout', checks: Object.fromEntries([
    ['reproducer-T-001', { argv: node('tests/budget.test.mjs'), timeoutMs: 30000 }],
    ['reproducer-T-002', { argv: node('tests/exceeded.test.mjs'), timeoutMs: 30000 }],
    ['suite', { argv: node('tests/**/*.test.mjs'), timeoutMs: 30000 }],
    hc('heldout-T-001', 't001.heldout.mjs'), hc('property-T-001', 'prop1.heldout.mjs'),
    hc('heldout-T-002', 't002.heldout.mjs'), hc('property-T-002', 'prop2.heldout.mjs')]) }
  const configPath = join(trusted, 'runner.json')
  writeFileSync(configPath, JSON.stringify(config, null, 2))
  return { root, repo, configPath, heldoutDir: held, base: baseSha, red, slice }
}
export function reset(sb) { git(sb.repo, 'reset', '-q', '--hard', sb.red); git(sb.repo, 'clean', '-fdxq') }
export function gradeArgs(sb, slice, extra = []) {
  const id = 'T-00' + slice
  return ['--config', sb.configPath, '--base', sb.base, '--red', sb.red, '--reproducer', 'reproducer-' + id, '--suite', 'suite',
    '--heldout', `heldout-${id},property-${id}`, '--protect', 'tests/fixtures/', ...extra]
}
