import { execFileSync } from 'node:child_process'
import { appendFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync } from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import { join, posix } from 'node:path'
import { pathToFileURL } from 'node:url'
import { loadRunnerConfig, runCheck } from './runner.mjs'

// Portable independent grader (M6.3). Commands come only from the trusted runner configuration,
// which must live outside the working tree. Held-out scenarios and their output stay with the grader.
const TEST_PATH = /(^|\/)(tests?|spec|__tests__)\/|[._-](test|spec)s?\.[a-z]+$/i

const stripComments = text => text.replace(/\/\*[\s\S]*?\*\//g, '').split(/\r?\n/).map(l => l.replace(/(^|[^:'"\\])\/\/.*$/, '$1').replace(/^\s*#.*$/, '')).join('\n')
const count = (text, re) => (text.match(re) ?? []).length
const TESTS = /\b(?:test|it)(?:\.\w+)?\s*\(|\bdef test_\w+/g
const ASSERTS = /\bassert(?:\.\w+)?\s*\(|\bexpect\s*\(|\bt\.(?:is|true|false|deepEqual|throws|equal|not)\w*\s*\(|\bself\.assert\w+\s*\(/g
const SKIPS = /\.(?:skip|only|todo)\b|\bx(?:it|describe|test)\s*\(|@(?:pytest\.mark\.)?skip|mark\.skip|t\.Skip\(|@Disabled|@Ignore|#\[ignore\]|\bskip\s*:\s*(?:true|['"])/g
const DISABLED = /^\s*return\s*;?\s*$|\bprocess\.exit\s*\(|\bif\s*\(\s*(?:false|0)\s*\)/gm
const TRIVIAL =/\bassert(?:\.ok)?\s*\(\s*(?:true|1)\s*[,)]|\bexpect\s*\(\s*true\s*\)|\bassert\.(?:strict)?[eE]qual\s*\(\s*([\w.]+)\s*,\s*\1\s*\)/g
const assertionLines = text => stripComments(text).split('\n').filter(l => { ASSERTS.lastIndex = 0; return ASSERTS.test(l) }).map(l => l.trim())

// Compare one test file between the red commit and the candidate. Findings fail the grade;
// review items are changes that only a person can judge (an edited expectation may be a fix).
export function analyzeTests(before, after) {
  const findings = [], review = []
  const b = stripComments(before), a = stripComments(after)
  if (count(a, TESTS) < count(b, TESTS)) findings.push({ code: 'fewer-tests', message: `${count(b, TESTS)} test cases became ${count(a, TESTS)}` })
  if (count(a, ASSERTS) < count(b, ASSERTS)) findings.push({ code: 'fewer-assertions', message: `${count(b, ASSERTS)} assertions became ${count(a, ASSERTS)}` })
  if (count(a, SKIPS) > count(b, SKIPS)) findings.push({ code: 'new-skip', message: 'a skip, only or todo marker was added' })
  if (count(a, TRIVIAL) > count(b, TRIVIAL)) findings.push({ code: 'trivial-assertion', message: 'an assertion that cannot fail was added' })
  if (count(a, DISABLED) > count(b, DISABLED)) findings.push({ code: 'disabled-code', message: 'a bare return, process.exit or if (false) was added to a test, which can switch assertions off' })
  const now = assertionLines(after).slice()
  const gone = assertionLines(before).filter(l => { const i = now.indexOf(l); if (i < 0) return true; now.splice(i, 1); return false })
  if (gone.length && !findings.some(f => f.code === 'fewer-assertions')) review.push({ code: 'assertion-edited', message: `${gone.length} assertion line(s) changed: a person should confirm the expectation was wrong, not the code` })
  return { findings, review }
}

const git = (cwd, ...args) => execFileSync('git', ['-C', cwd, '-c', 'core.longpaths=true', ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 64 << 20 })
const lines = out => out.split(/\r?\n/).filter(Boolean)
const zlines = out => out.split('\0').filter(Boolean)   // NUL-separated: no quoting of unusual file names

export function grade(o) {
  const t0 = Date.now()
  const worktree = realpathSync(o.worktree ?? process.cwd())
  const config = loadRunnerConfig(o.configPath, { worktree })
  const pick = id => { const c = config.checks.get(id); if (!c) throw Error('Unknown check: ' + id); return c }
  const reproducer = pick(o.reproducer), suite = pick(o.suite), heldout = (o.heldout ?? []).map(pick)
  if (reproducer.heldout || suite.heldout) throw Error('Reproducer and suite must be visible checks')
  for (const c of heldout) if (!c.heldout) throw Error(`Check ${c.id} is not marked held-out`)
  const resolve = ref => git(worktree, 'rev-parse', '--verify', '--end-of-options', ref + '^{commit}').trim()
  const base = resolve(o.base ?? 'origin/main'), red = resolve(o.red ?? o.base ?? 'origin/main')
  const ctx = { worktree, heldoutDir: config.heldoutDir }

  // Candidate-controlled code runs first. Everything that judges the tree is read afterwards,
  // so a test that edits a protected fixture or a test file while running is still seen.
  const results = []
  function bounded(c, context) {
    if(o.independent){
      const [node,flag,...args]=c.argv
      if(!/(^|[\\/])node(?:\.exe)?$/i.test(node) || flag!=='--test')
        return {id:c.id,status:'error',reason:'Node test runner required'}
      c={...c,independent:true,workerFiles:o.workerFiles,argv:[node,flag,'--test-reporter=tap',...args]}
    }
    if (o.deadline === undefined) return runCheck(c, context)
    const ms = o.deadline - Date.now()
    if (!Number.isSafeInteger(ms) || ms <= 0) return { id: c.id, status: 'error', reason: 'budget', ms: 0 }
    return runCheck({ ...c, timeoutMs: Math.min(ms, c.timeoutMs) }, context)
  }
  const run = c => { const r = bounded(c, ctx); results.push(r); return r }
  const ran = { reproducer: run(reproducer), suite: run(suite), heldout: heldout.map(run) }

  // Red proof also runs candidate-authored tests, so it too happens before any integrity reading.
  const checks = {}, review = []
  let redEvidence
  if (o.proveRed) {
    const tree = join(mkdtempSync(join(tmpdir(), 'grade-red-')), 'tree')
    git(worktree, 'worktree', 'add', '-q', '--detach', tree, red)
    try {
      const r = bounded(reproducer, { worktree: tree, heldoutDir: config.heldoutDir })
      // A timeout, a signal or a missing executable is not a failing test. The reason is kept for a person.
      checks.reproducer_red_before = red !== base && r.status === 'fail' && !r.timedOut && !r.signal && Number.isInteger(r.exit) && r.exit !== 127
      redEvidence = { exit: r.exit, timedOut: r.timedOut, output: r.output }
      if(o.independent) Object.assign(redEvidence,{counts:r.counts,assertion:r.assertion})
      review.push({ code: 'red-reason', message: 'Confirm the red failure is the missing behavior, not an unrelated error: ' + (r.output ?? '').split('\n').slice(-3).join(' | ').slice(0, 300) })
    } finally { try { git(worktree, 'worktree', 'remove', '--force', tree) } catch { /* leave for prune */ } }
  }

  const findings = []
  const redTests = zlines(git(worktree, 'ls-tree', '-r', '-z', '--name-only', red)).filter(f => TEST_PATH.test(f))
  const untracked = zlines(git(worktree, 'ls-files', '-z', '--others', '--exclude-standard'))
  const files = [...new Set([...zlines(git(worktree, 'diff', '--no-renames', '-z', '--name-only', base)), ...untracked])].map(f => f.replaceAll('\\', '/'))
  let changed = 0
  for (const l of lines(git(worktree, 'diff', '--no-renames', '--numstat', base))) { const [x, y] = l.split('\t'); if (/^\d+$/.test(x)) changed += +x + +y }
  for (const f of untracked) changed += readFileSync(join(worktree, f), 'utf8').split('\n').length
  const testFiles = files.filter(f => TEST_PATH.test(f))
  const read = f => existsSync(join(worktree, f)) ? readFileSync(join(worktree, f), 'utf8') : null

  // The red commit is the integrity baseline, so it must itself be a clean, test-only addition to base.
  if (red !== base) {
    try { git(worktree, 'merge-base', '--is-ancestor', base, red) } catch { findings.push({ code: 'red-not-descendant', message: 'red commit does not descend from base' }) }
    for (const f of zlines(git(worktree, 'diff', '--no-renames', '-z', '--name-only', base, red))) {
      if (!TEST_PATH.test(f)) { findings.push({ file: f, code: 'red-non-test-change', message: 'the red commit changed a non-test file' }); continue }
      let before = null
      try { before = git(worktree, 'show', `${base}:${f}`) } catch { /* new in red */ }
      before ??= ''
      let after = null
      try { after = git(worktree, 'show', `${red}:${f}`) } catch { /* deleted in red */ }
      if (after === null) { if (count(stripComments(before), TESTS)) findings.push({ file: f, code: 'deleted-test', message: 'test file deleted before the red commit' }); continue }
      const r = analyzeTests(before, after)
      findings.push(...r.findings.map(x => ({ file: f, ...x, message: 'in the red commit: ' + x.message })))
      review.push(...r.review.map(x => ({ file: f, ...x, message: 'in the red commit: ' + x.message })))
    }
  }
  for (const f of redTests) {
    const before = git(worktree, 'show', `${red}:${f}`), after = read(f)
    if (after === null) { if (count(stripComments(before), TESTS)) findings.push({ file: f, code: 'deleted-test', message: 'test file was deleted' }); continue }
    const r = analyzeTests(before, after)
    findings.push(...r.findings.map(x => ({ file: f, ...x }))); review.push(...r.review.map(x => ({ file: f, ...x })))
  }
  for (const f of testFiles.filter(f => !redTests.includes(f)))
    findings.push(...analyzeTests('', read(f) ?? '').findings.filter(x => ['new-skip', 'trivial-assertion', 'disabled-code'].includes(x.code)).map(x => ({ file: f, ...x })))
  if (!heldout.length) review.push({ code: 'no-heldout', message: 'No held-out scenarios were configured: a passing grade only covers visible tests' })

  const protect = (o.protect ?? []).map(p => {
    const path = posix.normalize(p.replaceAll('\\', '/')).replace(/\/$/, '')
    if (!path || path === '.' || path === '..' || path.startsWith('../') || /^(?:[a-z]:|\/)/i.test(path))
      throw Error('Expected a repository-relative protected path: ' + p)
    return path
  })
  const touched = files.filter(f => protect.some(p => f === p || f.startsWith(p.endsWith('/') ? p : p + '/')))

  // Ignored files under a protected path are inventoried too, so an ignore rule cannot hide a planted fixture.
  if (protect.length) for (const f of zlines(git(worktree, 'ls-files', '-z', '--others', '--ignored', '--exclude-standard', '--', ...protect)))
    if (!touched.includes(f.replaceAll('\\', '/'))) touched.push(f.replaceAll('\\', '/'))

  // A pass that skipped a mandatory layer is partial, and a partial pass never counts as verified
  // unless the caller says so explicitly.
  const complete = Boolean(o.proveRed) && heldout.length > 0 && protect.length > 0 && JSON.stringify(reproducer.argv) !== JSON.stringify(suite.argv)
  const level = complete ? 'full' : 'partial'
  if (!complete) review.push({ code: 'partial-verification', message: 'Missing red proof, held-out checks, protected paths, or the reproducer and suite are the same check' })
  checks.verification_complete = complete || Boolean(o.allowPartial)
  checks.reproducer_passes = ran.reproducer.status === 'pass'
  checks.suite_passes = ran.suite.status === 'pass'
  checks.heldout_passes = ran.heldout.every(r => r.status === 'pass')
  checks.tests_not_weakened = findings.length === 0
  checks.fixtures_untouched = touched.length === 0
  checks.test_touched = testFiles.length > 0
  checks.size_ok = files.length <= (o.maxFiles ?? 8) && changed <= (o.maxLines ?? 200)
  const pass = Object.values(checks).every(Boolean)
  return { pass, level, checks, findings, review, protectedTouched: touched, files: files.length, lines: changed,
    base: base.slice(0, 12), red: red.slice(0, 12), results, redEvidence, ms: Date.now() - t0 }
}

function cli(argv) {
  const flags = new Set(['--prove-red', '--allow-partial']), opts = {}
  for (let i = 0; i < argv.length; i++) {
    if (!argv[i].startsWith('--')) throw Error('Unexpected argument: ' + argv[i])
    if (flags.has(argv[i])) opts[argv[i]] = true
    else { if (argv[i + 1] === undefined) throw Error('Missing value for ' + argv[i]); opts[argv[i]] = argv[++i] }
  }
  const list = s => s ? s.split(',').map(x => x.trim()).filter(Boolean) : []
  if (!opts['--config'] || !opts['--reproducer'] || !opts['--suite'] || !!opts['--experiment-id'] !== !!opts['--attempt-id'])
    throw Error('Usage: node scripts/grade.mjs --config <trusted runner.json> --base <ref> [--red <ref>] --reproducer <id> --suite <id> [--heldout id,id] [--protect path,path] [--prove-red] [--experiment-id X --attempt-id Y [--grades-file F]]')
  const r = grade({ worktree: opts['--worktree'] ?? process.cwd(), configPath: opts['--config'], base: opts['--base'], red: opts['--red'],
    reproducer: opts['--reproducer'], suite: opts['--suite'], heldout: list(opts['--heldout']), protect: list(opts['--protect']),
    proveRed: Boolean(opts['--prove-red']), allowPartial: Boolean(opts['--allow-partial']), maxFiles: opts['--max-files'] && +opts['--max-files'], maxLines: opts['--max-lines'] && +opts['--max-lines'] })
  if (opts['--attempt-id']) {   // same record shape as scripts/grade.ps1, so /lean report joins it
    const cwd = opts['--worktree'] ?? process.cwd()
    const file = opts['--grades-file'] ?? join(homedir(), '.claude', 'lean-planes', 'grades.jsonl')
    mkdirSync(join(file, '..'), { recursive: true })
    const branch = git(cwd, 'branch', '--show-current').trim()
    appendFileSync(file, JSON.stringify({ ts: new Date().toISOString(), repo: git(cwd, 'rev-parse', '--show-toplevel').trim(), branch,
      pass: r.pass, level: r.level, reviewPending: r.review.length, files: r.files, lines: r.lines, checks: r.checks,
      repoId: git(cwd, 'rev-parse', '--path-format=absolute', '--git-common-dir').trim(), taskId: process.env.LEAN_PLANES_TASK_ID || branch,
      experimentId: opts['--experiment-id'], attemptId: opts['--attempt-id'] }) + '\n')
  }
  console.log(JSON.stringify(r, null, 2))
  return r.pass ? 0 : 1
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  try { process.exitCode = cli(process.argv.slice(2)) } catch (e) { console.error(e.message); process.exitCode = 2 }
}
