import { createHash } from 'node:crypto'
import { counts } from './independent.mjs'
import { withSnapshot } from './snapshot.mjs'
import { workerPlan } from './worker.mjs'
import { readFileSync, realpathSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path'

// Trusted runner configuration (M6.2/M6.3). It names every command the grader may run.
// It must live outside the working tree, so the writer cannot edit what judges it.
const SHELLS = /^(?:sh|bash|zsh|dash|fish|ksh|csh|tcsh|cmd|powershell|pwsh|wsl|env)(?:\.exe)?$/i
const ID = /^[a-z0-9][a-z0-9._-]*$/i
export const MAX_TIMEOUT_MS = 600000
const ENV_KEEP = ['PATH', 'Path', 'SystemRoot', 'SYSTEMROOT', 'TEMP', 'TMP', 'TMPDIR', 'HOME', 'USERPROFILE', 'LANG']

export const outside = (child, parent) => {
  const rel = relative(realpathSync(parent), realpathSync(child))
  return rel === '..' || rel.startsWith('..' + sep) || isAbsolute(rel)
}

export function loadRunnerConfig(path, { worktree }) {
  if (!outside(path, worktree)) throw Error('Runner configuration is inside the working tree: ' + path)
  const raw = JSON.parse(readFileSync(path, 'utf8'))
  if (raw?.version !== 1 || typeof raw.checks !== 'object' || !raw.checks) throw Error('Runner configuration needs version 1 and checks')
  const dir = dirname(realpathSync(path))
  let heldoutDir = null
  if (raw.heldoutDir !== undefined) {
    heldoutDir = realpathSync(resolve(dir, String(raw.heldoutDir)))
    if (!outside(heldoutDir, worktree)) throw Error('Held-out directory is inside the working tree')
  }
  const checks = new Map()
  for (const [id, c] of Object.entries(raw.checks)) {
    if (!ID.test(id)) throw Error('Invalid check id: ' + id)
    const known = new Set(['argv', 'timeoutMs', 'heldout', 'files'])
    if (!c || typeof c !== 'object' || Object.keys(c).some(k => !known.has(k))) throw Error(`Check ${id}: unknown or missing settings`)
    if (!Array.isArray(c.argv) || !c.argv.length || c.argv.some(a => typeof a !== 'string' || !a)) throw Error(`Check ${id}: argv must be a non-empty array of strings`)
    if (SHELLS.test(c.argv[0].split(/[\\/]/).pop())) throw Error(`Check ${id}: shells and wrappers are not allowed`)
    const timeoutMs = c.timeoutMs ?? 60000
    if (!Number.isInteger(timeoutMs) || timeoutMs < 1 || timeoutMs > MAX_TIMEOUT_MS) throw Error(`Check ${id}: timeoutMs out of range`)
    if (c.heldout && !heldoutDir) throw Error(`Check ${id}: held-out checks need heldoutDir`)
    const files = c.files ?? {}
    for (const [f, h] of Object.entries(files)) if (!/^[0-9a-f]{64}$/.test(h) || f.split(/[\\/]/).includes('..')) throw Error(`Check ${id}: bad pinned file ${f}`)
    if (c.heldout && !Object.keys(files).length) throw Error(`Check ${id}: held-out checks must pin their files by sha256`)
    if (c.heldout) {   // the file that actually runs must be the file that is pinned
      const used = c.argv.slice(1).filter(a => a.includes('${HELDOUT}'))
      for (const arg of used) {
        const match = /^(?:--?[\w-]+=)?\$\{HELDOUT\}[\\/](.+)$/.exec(arg)
        if (!match || match[1].includes('${') || !Object.hasOwn(files, match[1]))
          throw Error(`Check ${id}: every held-out file must be pinned`)
      }
      if (!used.length) throw Error(`Check ${id}: a held-out file must be pinned`)
    }
    checks.set(id, { id, argv: c.argv, timeoutMs, heldout: Boolean(c.heldout), files })
  }
  return { path, checks, heldoutDir }
}

const sha = file => createHash('sha256').update(readFileSync(file)).digest('hex')

// No shell. Reduced environment. Held-out output is withheld so a failure cannot leak the scenario.
export function runCheck(check, { worktree, heldoutDir, cwd = worktree }) {
  const started = Date.now()
  const verifyPins = () => {
    if (!check.heldout) return
    for (const [f, h] of Object.entries(check.files)) {
      let actual = null
      try {
        const file = join(heldoutDir, f)
        if (!outside(file, heldoutDir) && outside(file, worktree)) actual = sha(file)
      } catch { /* missing */ }
      if (actual !== h) return { id: check.id, status: 'error', reason: 'held-out file missing or changed: ' + f, ms: Date.now() - started }
    }
  }
  const before = verifyPins()
  if (before) return before
  const sub = a => a.replaceAll('${WORKTREE}', () => worktree).replaceAll('${HELDOUT}', () => check.heldout ? heldoutDir ?? '' : '')
  const env = Object.fromEntries(ENV_KEEP.filter(k => process.env[k]).map(k => [k, process.env[k]]))
  env.LEAN_WORKTREE = worktree
  if (heldoutDir && check.heldout) env.LEAN_HELDOUT = heldoutDir   // visible tests never learn where scenarios live
  const options={shell:false,windowsHide:true,timeout:check.timeoutMs,encoding:'utf8',maxBuffer:8<<20}
  let r
  if(check.workerFiles){
    const script=check.argv.at(-1)
    if(check.heldout ? !script.startsWith('${HELDOUT}/') : isAbsolute(script) || script.includes('${'))
      return {id:check.id,status:'error',reason:'unsupported worker script'}
    r=withSnapshot(worktree,check.workerFiles,dir=>{
      const ms=check.timeoutMs-(Date.now()-started)
      const plan=workerPlan({mode:'check',node:process.execPath,cwd:dir,ms,
        script:sub(script),args:check.argv.slice(1,-1)})
      return spawnSync(plan.command,plan.args,{...options,timeout:ms,cwd:'/',env:plan.env,killSignal:'SIGKILL'})
    })
  } else r=spawnSync(check.argv[0],check.argv.slice(1).map(sub),{...options,cwd,env})
  const after = verifyPins()
  if (after) return after
  const ms = Date.now() - started
  if (r.error && r.error.code !== 'ETIMEDOUT') return { id: check.id, status: 'error', reason: 'could not start: ' + r.error.code, ms }
  const timedOut = r.error?.code === 'ETIMEDOUT'
  const status = !timedOut && r.status === 0 ? 'pass' : 'fail'
  const tail = (r.stdout + r.stderr).split(/\r?\n/).filter(Boolean).slice(-12).join('\n').slice(-1500)
  return { id: check.id, status, exit: r.status, signal: r.signal, timedOut, ms,
    ...(check.independent ? {counts:counts(r.stdout ?? ''),
      assertion:/^\s+code: ['"]?ERR_ASSERTION['"]?\r?$/m.test(r.stdout)} : {}),
    ...(check.heldout ? {} : { output: tail }) }
}
