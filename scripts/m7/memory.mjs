import { readFileSync, writeFileSync, realpathSync, renameSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { randomUUID } from 'node:crypto'
import { git, hash, sensitive, snapshot } from './repo.mjs'
import { loadRunnerConfig, runCheck, outside } from '../runner.mjs'

// Persist only provenance and digests. Recover the value from live, matching evidence.
function inspect(dir, {kind,key,scope,line,config}) {
  if (!['term','decision','command'].includes(kind) || typeof key !== 'string' || !/^[\w][\w.-]{0,95}$/.test(key) || sensitive(key)) throw Error('Invalid memory key')
  const {root,files} = snapshot(dir)
  if (!files.has(scope) || sensitive(scope)) throw Error('Unavailable scope')
  const revision = git(root,'rev-parse','--verify','HEAD').trim()
  const branch = git(root,'rev-parse','--abbrev-ref','HEAD').trim()
  const storage = realpathSync(git(root,'rev-parse','--absolute-git-dir').trim())
  const path = join(storage,'lean-m7-'+hash(JSON.stringify([root,kind,key,scope]))+'.json')
  const proof = {version:1,revision,branch:hash(branch),scope:hash(scope),source:hash(files.get(scope))}
  let value, check
  if (kind === 'command') {
    const cfg = loadRunnerConfig(config,{worktree:root})
    check = cfg.checks.get(key)
    if (!check || check.heldout || !outside(config,root)) throw Error('Expected a visible trusted check')
    proof.runner = hash(JSON.stringify([realpathSync(config),check]))
    proof.inputs = hash(JSON.stringify([...files].map(([f,s])=>[f,hash(s)])))
    value = key
  } else {
    if (!Number.isSafeInteger(line) || line < 1) throw Error('Expected a source line')
    value = files.get(scope).split(/\r?\n/)[line-1]?.trim()
    if (!value || value.length > 320 || sensitive(value) || /[\x00-\x1f]/.test(value)) throw Error('Unsafe or missing evidence')
    proof.line = line
  }
  proof.binding = hash(JSON.stringify([root,kind,key,scope,proof]))
  return {root,path,proof,check,result:{kind,key,scope,line:proof.line,revision,value}}
}
export function remember(dir,item) {
  const s = inspect(dir,item)
  if (s.check) {
    // A new attempt supersedes the previous success even if this run fails.
    rmSync(s.path,{force:true})
    if (runCheck(s.check,{worktree:s.root}).status !== 'pass') throw Error('Verification failed')
    if (inspect(dir,item).proof.binding !== s.proof.binding) throw Error('Evidence changed during verification')
  } else if (item.verified !== true) throw Error('Source confirmation required')
  const temp = s.path+'.'+randomUUID()
  try {
    writeFileSync(temp,JSON.stringify(s.proof),{flag:'wx',mode:0o600})
    renameSync(temp,s.path)
  } finally { rmSync(temp,{force:true}) }
  return s.result
}
export function recall(dir,item) {
  try {
    const s = inspect(dir,item)
    if (readFileSync(s.path,'utf8') === JSON.stringify(s.proof)) return s.result
  } catch { /* Missing, malformed or stale evidence is a cache miss. */ }
  return null
}
