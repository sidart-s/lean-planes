import test from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const runner = fileURLToPath(new URL('../scripts/check.mjs', import.meta.url))
function fixture(text, exit = 0, flags = []) {
  const child = spawnSync(process.execPath, [runner, ...flags, '--', process.execPath, '-e',
    "process.stdin.pipe(process.stdout); process.exitCode=" + exit], { input: text, encoding: 'utf8' })
  assert.equal(child.status, exit, child.stderr)
  const report = JSON.parse(child.stdout)
  assert.equal(report.exit, exit)
  return { report, log: readFileSync(report.log, 'utf8') }
}

test('passing Claude Code output has counts and log pointer', () => {
  const { report } = fixture('(pass) ok\n 1 pass\n 0 fail\n')
  assert.equal(report.status, 'passed')
  assert.deepEqual(report.counts, { passed: 1, failed: 0 })
})

test('deduplicate failures without dropping evidence or changing exit status', () => {
  const { report } = fixture('(fail) login [3.22ms]\n  at tests/login.ts:12:5\n(fail) login [4.10ms]\n  at tests/login.ts:12:5\n 1 pass\n 2 fail\n', 17)
  assert.equal(report.status, 'failed')
  assert.equal(report.failures.length, 1)
  assert.equal(report.failures[0].occurrences, 2)
  assert.deepEqual(report.failures[0].locations, ['tests/login.ts:12:5'])
})

test('truncated, contradictory and unknown output never become a verified pass', () => {
  assert.equal(fixture('(fail) partial\n 1 pass').report.status, 'failed')
  assert.equal(fixture(' 1 pass\n 0 fail\n', 7).report.status, 'failed')
  assert.equal(fixture('new format\n').report.status, 'unknown')
  assert.equal(fixture(' 2 pass\n').report.status, 'unknown')
  assert.equal(fixture('0 pass\n0 fail\n').report.status, 'unknown')
  assert.equal(fixture('unknown\n', 42).report.status, 'failed')
})

test('details expand bounded output while full logs retain late failures and redact secrets', () => {
  const text = 'Authorization: Bearer abc123fake\n{"password":"never display this"}\n-----BEGIN PRIVATE KEY-----\nprivateMaterial\n-----END PRIVATE KEY-----\n' +
    'x'.repeat(100000) + '\n' + Array.from({length: 12}, (_, i) => '(fail) case'+i+' TOKEN=veryprivate').join('\n') + '\n0 pass\n12 fail\n'
  const normal = fixture(text, 1)
  const detail = fixture(text, 1, ['--detail'])
  assert.equal(normal.report.distinct, 12)
  assert.equal(normal.report.omitted, 7)
  assert.equal(detail.report.failures.length, 12)
  assert.match(normal.log, /case11/)
  for (const item of [normal,detail])
    assert.doesNotMatch(JSON.stringify(item), /abc123fake|never display this|privateMaterial|veryprivate/)
})

test('stderr failures remain visible and missing executables fail closed', () => {
  const child = spawnSync(process.execPath, [runner,'--',process.execPath,'-e',
    "console.error('(fail) stderr example');console.log('1 pass\\n0 fail');process.exitCode=8"],{encoding:'utf8'})
  const summary = JSON.parse(child.stdout)
  assert.equal(child.status,8)
  assert.equal(summary.status,'failed')
  assert.equal(summary.failures[0].name,'stderr example')
  const missing = spawnSync(process.execPath, [runner,'--','lean-missing-runner-fixture'],{encoding:'utf8'})
  assert.equal(missing.status,127)
  assert.equal(JSON.parse(missing.stdout).status,'failed')
})

test('a TAP failure after a passing count overrides the summary', () => {
  const tap = fixture('# pass 1\n# fail 0\nnot ok 2 - late failure\n')
  assert.equal(tap.report.status,'failed')
  assert.equal(tap.report.exit,0)
  assert.match(tap.report.failures[0].name,/late failure/)
})
