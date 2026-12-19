// M9 adapter: versioned JSON protocol, JavaScript reference engine and optional Rust engine.
// Every request is validated here before dispatch. Native output is accepted only from a package
// whose manifest hash matches. Any native problem falls back to the JavaScript reference.
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { lstatSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { snapshot } from '../m7/repo.mjs'
import { indexRepo } from '../m7/graph.mjs'
import { parseReview, PHASES, bucketCost, family, normPath, reportData } from '../../hooks/lib.ts'

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const MAX_INPUT = 32 * 1024 * 1024
const SAFE = Number.MAX_SAFE_INTEGER
const exeName = process.platform === 'win32' ? 'lean-engine.exe' : 'lean-engine'
const word = /^[A-Za-z_$][\w$]{0,95}$/
const isTest = f => /(^|\/)(?:__tests__|tests?|spec)\/|[._-](test|spec)\.[cm]?js$/i.test(f)
// Copy of the private helper in hooks/lib.ts. The M1 parity test detects drift.
const repoKey = p => /^[a-z]:[\\/]|^\\\\/i.test(p) ? normPath(p) : p.replace(/\/+$/, '')

function fail(msg) { throw new Error('Invalid M9 request: ' + msg) }
function keys(obj, allowed, what) {
  if (obj === null || typeof obj !== 'object' || Array.isArray(obj)) fail(what + ' must be an object')
  for (const k of Object.keys(obj)) if (!allowed.includes(k)) fail('unknown field ' + k + ' in ' + what)
}
const count = n => Number.isSafeInteger(n) && n >= 0

function validateSearch(r) {
  keys(r, ['version', 'op', 'symbols', 'limit', 'frames'], 'request')
  if (!Number.isInteger(r.limit) || r.limit < 1 || r.limit > 100) fail('limit must be 1..100')
  if (!Array.isArray(r.symbols) || !r.symbols.length || r.symbols.length > 128) fail('symbols must hold 1..128 names')
  if (!Array.isArray(r.frames) || !r.frames.length || r.frames.length > 128) fail('frames must hold 1..128 entries')
  if (r.symbols.length * r.frames.length * r.limit > 100_000) fail('request too large')
  if (new Set(r.symbols).size !== r.symbols.length || !r.symbols.every(s => typeof s === 'string' && word.test(s)))
    fail('symbols must be unique identifiers')
  let stamp = null
  const files = new Set()
  for (const f of r.frames) {
    keys(f, ['previous', 'stamp', 'skipped', 'changes'], 'frame')
    if (f.previous !== stamp || typeof f.stamp !== 'string' || !f.stamp) fail('stale or broken frame chain')
    if (!count(f.skipped) || !Array.isArray(f.changes)) fail('bad frame')
    const touched = new Set()
    for (const c of f.changes) {
      if (!Array.isArray(c) || c.length !== 2 || typeof c[0] !== 'string' || (c[1] !== null && typeof c[1] !== 'string'))
        fail('bad change')
      const [name, text] = c
      if (touched.has(name) || /[\\:\x00-\x1f\x7f]/.test(name) || name.split('/').some(s => s === '' || s === '.' || s === '..'))
        fail('bad path ' + JSON.stringify(name))
      touched.add(name)
      if (text === null) { if (!files.delete(name)) fail('delete of unknown file') } else files.add(name)
    }
    stamp = f.stamp
  }
}

function validateSummary(r) {
  keys(r, ['version', 'op', 'runs', 'grades', 'currentRepo', 'merged'], 'request')
  if (!Array.isArray(r.runs) || !Array.isArray(r.grades) || !Array.isArray(r.merged) ||
    typeof (r.currentRepo ?? '') !== 'string' || !r.merged.every(s => typeof s === 'string')) fail('bad summary input')
}

function validate(r) {
  if (!r || r.version !== 1) fail('unsupported version')
  if (r.op === 'search') validateSearch(r)
  else if (r.op === 'summary') validateSummary(r)
  else fail('unsupported op')
}

// ---- JavaScript reference engine ----

function searchJs({ symbols, limit, frames }) {
  const files = new Map()
  return frames.map(f => {
    for (const [name, text] of f.changes) {
      if (text === null) { files.delete(name); continue }
      const lines = text.split(/\r\n?|\n/)
      const lineSets = symbols.map(s => {
        const literal = new RegExp('(?<![\\w$])' + s.replaceAll('$', '\\$&') + '(?![\\w$])')
        const hits = []
        lines.forEach((line, i) => { if (hits.length <= limit && literal.test(line)) hits.push(i + 1) })
        return hits
      })
      files.set(name, { test: isTest(name), lineSets })
    }
    const names = [...files.keys()].sort()
    return symbols.map((_, id) => {
      const warnings = f.skipped > 0 ? ['skipped sources'] : []
      const hits = []
      let long = false, truncated = false
      for (const test of [true, false]) for (const name of names) {
        const file = files.get(name)
        if (file.test !== test || !file.lineSets[id].length) continue
        if (name.length > 300) { long = true; continue }
        for (const line of file.lineSets[id]) {
          if (hits.length === limit) { truncated = true; break }
          hits.push({ file: name, line, kind: test ? 'test' : 'search' })
        }
      }
      if (long) warnings.push('long path')
      return { mode: 'search', warnings, hits, truncated }
    })
  })
}

function summaryInput({ runs, grades, merged, currentRepo }) {
  return [runs, grades, new Set(merged), currentRepo ?? '']
}
const summaryJs = r => reportData(...summaryInput(r)).summary

// Rows for the native summary. attempts[i] corresponds to the i-th run with steps > 0.
function summaryGroups(r) {
  const data = reportData(...summaryInput(r))
  const active = r.runs.filter(x => x.steps > 0)
  const merged = new Set(r.merged), current = repoKey(r.currentRepo ?? '')
  const phase = x => x.experimentId || x.phase
  const phases = new Set(data.attempts.map(a => a.experimentId))
  const order = [...PHASES.filter(p => phases.has(p)), ...[...phases].filter(p => !PHASES.includes(p))]
  return order.map(name => {
    const rows = []
    data.attempts.forEach((a, i) => {
      if (a.experimentId !== name) return
      const run = active[i], repo = repoKey(a.repoId), t = a.tokens
      if (phase(run) !== name) fail('internal attempt mismatch')
      rows.push({
        task: JSON.stringify([repo, a.taskId]), passed: a.outcome === 'passed',
        merged: (repo === current || repo + '/.git' === current) && merged.has(a.branch),
        tokens: [t.requests, t.input, t.output, t.cacheRead, t.cacheWrite5m, t.cacheWrite1h],
        unknownWriteTokens: a.unknownWriteTokens, estimate: a.estimate, engine: a.engine, gaps: a.gaps,
        families: a.estimate === null ? [] : Object.entries(run.models).map(([m, b]) => [family(m), bucketCost(m, b)]),
        reviewCalls: run.reviewCalls ?? 0, advisorCalls: run.advisorCalls, repeatFailures: run.repeatFailures,
        peakContext: run.peakContext, haikuOver100k: run.haikuOver100k,
      })
    })
    return { phase: name, rows }
  })
}

// ---- native package ----

const sha256 = data => createHash('sha256').update(data).digest('hex')
export function packageDir() {
  return join(root, 'native', 'dist', `${process.platform}-${process.arch}`)
}
export function executable(options = {}) {
  return join(options.packageDir ?? packageDir(), exeName)
}

// Returns {exe} for a verified engine or {reason}. Never executes anything.
function trusted(dir, docker = false) {
  const platform = docker ? 'linux' : process.platform
  const arch = docker ? 'x64' : process.arch
  const file = docker ? 'lean-engine' : exeName
  let manifest
  try { manifest = JSON.parse(readFileSync(join(dir, 'manifest.json'), 'utf8')) } catch { return { reason: 'manifest missing or corrupt' } }
  if (manifest?.version !== 1 || manifest.file !== file || typeof manifest.sha256 !== 'string' || !/^[0-9a-f]{64}$/.test(manifest.sha256)) return { reason: 'manifest invalid' }
  if (manifest.platform !== platform || manifest.arch !== arch) return { reason: 'manifest is for another platform' }
  const exe = join(dir, file)
  try {
    if (!lstatSync(exe).isFile()) return { reason: 'engine is not a regular file' }
    if (sha256(readFileSync(exe)) !== manifest.sha256) return { reason: 'engine hash mismatch' }
  } catch { return { reason: 'engine missing' } }
  return { exe }
}

// Explicit opt-in only. The Linux process receives JSON on stdin, no worktree mount.
function runNative(request, options = {}) {
  const docker = options.native === 'docker'
  if (docker && process.platform !== 'win32') return { reason:'Docker Desktop mode requires Windows' }
  const dir = docker ? join(root,'native','dist','linux-x64') : options.packageDir ?? packageDir()
  const exe = trusted(dir, docker)
  if (!exe.exe) return { reason: exe.reason }
  const input = JSON.stringify(request)
  if (Buffer.byteLength(input) > MAX_INPUT) return { reason: 'request over 32 MiB' }
  const settings = { input, encoding:'utf8', shell:false, timeout:30_000, maxBuffer:64 << 20, windowsHide:true }
  let r
  if (docker) {
    if (exe.exe.includes(',')) return { reason:'unsupported Docker mount path' }
    const cli = [join(process.env.LOCALAPPDATA ?? '', 'Programs','DockerDesktop','resources','bin','docker.exe'),
      join(process.env.ProgramFiles ?? '', 'Docker','Docker','resources','bin','docker.exe')]
      .find(p => /^[A-Za-z]:[\\/]/.test(p) && lstatSync(p,{throwIfNoEntry:false})?.isFile())
    if (!cli) return {reason:'Docker Desktop CLI unavailable'}
    const args = ['--host','npipe:////./pipe/dockerDesktopLinuxEngine','run','--pull=never','--rm','-i',
      '--network','none','--read-only','--user','65534:65534','--cap-drop','ALL',
      '--security-opt','no-new-privileges','--memory','384m','--pids-limit','12',
      '--mount',`type=bind,source=${exe.exe},target=/opt/lean-engine,readonly`,
      '--entrypoint','/opt/lean-engine','lean-planes-m9:local']
    const {SystemRoot,USERPROFILE,LOCALAPPDATA,TEMP} = process.env
    r = spawnSync(cli,args,{...settings,env:{SystemRoot,USERPROFILE,LOCALAPPDATA,TEMP}})
  } else {
    r = spawnSync(exe.exe, [], {...settings,env:{}})
  }
  if (r.error) return { reason: 'spawn failed: ' + r.error.code }
  if (r.status !== 0) return { reason: 'engine exit ' + r.status }
  try {
    const out = JSON.parse(r.stdout)
    if (out?.version === 1 && (request.op === 'review'
      ? typeof out.value === 'string'
      : Array.isArray(out.value) && out.value.length === (request.frames ?? request.groups).length &&
        (request.op === 'search'
          ? out.value.every(row => Array.isArray(row) && row.length === request.symbols.length)
          : out.value.every(row => Number.isFinite(row?.reviewsPerTask))))) return { value: out.value }
  } catch {}
  return { reason: 'malformed engine output' }
}

function dispatch(request, js, nativeRequest, options = {}) {
  validate(request)
  if (options.native === false) return { engine: 'js', value: js(request), reason: 'native disabled' }
  const n = runNative(nativeRequest(request), options)
  return n.value === undefined ? { engine: 'js', value: js(request), reason: n.reason } : { engine: 'rust', value: n.value }
}

export function searchBatch(input, options) {
  return dispatch(input, searchJs, r => r, options)
}

export function summary(input, options) {
  const request = { version: 1, op: 'summary', ...input }
  return dispatch(request, summaryJs, r => ({ version: 1, op: 'summary', groups: summaryGroups(r) }), options)
}

// Build one delta frame from consecutive search-mode graphs (before may be null).
export function frame(before, g) {
  const changes = []
  for (const [name, text] of g.files) if (before?.files.get(name) !== text) changes.push([name, text])
  for (const name of before?.files.keys() ?? []) if (!g.files.has(name)) changes.push([name, null])
  changes.sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0))
  return { previous: before?.stamp ?? null, stamp: g.stamp, skipped: g.warnings.has('skipped sources') ? 1 : 0, changes }
}

export function searchRepo(dir, symbols, options) {
  const g = indexRepo(dir, { search: true })
  const r = searchBatch({ version: 1, op: 'search', symbols, limit: options?.limit ?? 24, frames: [frame(null, g)] }, options)
  if (snapshot(g.root,true).stamp !== g.stamp) throw Error('Stale index, rebuild before querying')
  return { ...r, value: r.value[0] }
}

// The interactive hook uses the same reference parser. A native disagreement
// must never promote an unverified verdict to approval.
export function reviewDecision(raw, options = {}) {
  const value = parseReview(raw)
  if (options.native === false || typeof raw !== 'string' || raw.length > 8192)
    return {engine:'js', value}
  const result = runNative({version:1, op:'review', raw}, options)
  if (result.value === value) return {engine:'rust', value}
  return {engine:'js', value:result.reason ? value : 'INVALID', reason:result.reason ?? 'review disagreement'}
}
