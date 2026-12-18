import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { realpathSync, lstatSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { namesSecret } from '../../hooks/lib.ts'

export const hash = data => createHash('sha256').update(data).digest('hex')
export const git = (root,...args) => execFileSync('git',['-C',root,...args],{encoding:'utf8',stdio:'pipe',maxBuffer:32<<20})
const excluded = /(^|\/)(?:\.git|\.aws|\.ssh|\.claude|\.codex|\.env[^/]*|node_modules|vendor|dist|build|out|target|coverage|generated|__generated__|\.next|\.cache|evidence|local-m\d+|secrets?|credentials?|private|heldout)(?:[./]|$)|\.(?:bundle|min|generated|gen|map|lock|log)(?:\.|$)|(?:package-lock|npm-shrinkwrap)\.json$/i
export const sensitive = text => namesSecret(text) || /(?:password|passwd|secret|token|api[_-]?key|authorization|private[_-]?key)["']?\s*[:=]|-----BEGIN .*PRIVATE KEY|(?:sk-|gh[pousr]_|github_pat_|AKIA)[\w-]{12,}|:\/\/[^/\s]+:[^/\s]+@|\bBearer\s+\S+|[A-Za-z0-9+/=_-]{40,}/i.test(text)

export function snapshot(dir, jsOnly = false) {
  const root = realpathSync(dir)
  if (git(root,'rev-parse','--show-prefix').trim() !== '') throw Error('Use a Git worktree root')
  const files = new Map()
  let skipped = 0
  const names = git(root,'ls-files','-z','--cached','--others','--exclude-standard').split('\0').filter(Boolean)
  for (const f of [...new Set(names)].sort()) {
    if (jsOnly && !/\.[cm]?js$/i.test(f)) continue
    if (excluded.test(f) || namesSecret(f) || /[\\:\x00-\x1f]/.test(f)) continue
    const path = join(root,f)
    try {
      const stat = lstatSync(path)
      if (!stat.isFile() || relative(root,realpathSync(path)).replaceAll('\\','/') !== f || stat.size > 1024*1024) { skipped++; continue }
      const text = readFileSync(path,'utf8')
      if (text.includes('\0') || text.includes('\ufffd') || /^\s*-----BEGIN [A-Z ]*PRIVATE KEY-----/m.test(text) ||
          /@generated\b|auto[- ]generated|generated file\b/i.test(text.slice(0,512))) { skipped++; continue }
      files.set(f,text)
    } catch (e) { if (e.code !== 'ENOENT') throw e; skipped++ }
  }
  const state = git(root,'status','--porcelain=v2','--branch','--untracked-files=no','--ignore-submodules=all')
    .split('\n').filter(line=>line.startsWith('# branch.oid ') || line.startsWith('# branch.head '))
  const stamp = hash(JSON.stringify([state,skipped,[...files].map(([f,s])=>[f,hash(s)])]))
  return {root,files,skipped,stamp}
}
