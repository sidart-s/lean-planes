import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

// Deterministic SPEC.md lint (M6.1). Content is data; nothing here executes.
const required = ['Goal', 'Non-goals', 'Constraints', 'Glossary', 'Interfaces touched', 'Acceptance',
  'Unresolved decisions', 'Slices', 'Risks and unknowns']
const OPEN = new Set(['acceptance', 'design'])
const CLOSED = new Set(['assumed', 'resolved'])
export const MAX_OPEN_QUESTIONS = 7

function sections(text) {
  const out = new Map()
  let name = null
  for (const line of text.split(/\r?\n/)) {
    const h = /^##\s+(.+?)\s*$/.exec(line)
    if (h) { name = h[1].toLowerCase(); out.set(name, []) } else if (name) out.get(name).push(line)
  }
  return out
}
const bullets = lines => lines.filter(l => /^\s*-\s+/.test(l)).map(l => l.replace(/^\s*-\s+/, '').trim())

export function lintSpec(text, { checks } = {}) {
  const errors = []
  const err = (code, message) => errors.push({ code, message })
  const sec = sections(text)
  for (const name of required)
    if (!sec.has(name.toLowerCase())) err('missing-section', 'Missing section: ' + name)

  const terms = new Set()
  const glossary = bullets(sec.get('glossary') ?? [])
  if (sec.has('glossary') && !glossary.length) err('empty-glossary', 'Glossary needs at least one term')
  for (const g of glossary) {
    const m = /^\**([^:*]+?)\**\s*:\s*(\S.*)$/.exec(g)
    if (!m) { err('bad-term', 'Glossary entry needs "Term: definition": ' + g); continue }
    const key = m[1].trim().toLowerCase()
    if (terms.has(key)) err('duplicate-term', 'Duplicate glossary term: ' + m[1])
    terms.add(key)
  }

  const decisions = []
  for (const d of bullets(sec.get('unresolved decisions') ?? [])) {
    const m = /^(D\d+)\s*\[([^\]]*)\]\s*:\s*(.+)$/.exec(d)
    if (!m) { err('bad-decision', 'Decision needs "D# [tag]: text": ' + d); continue }
    const [, id, tag, body] = m
    if (decisions.some(x => x.id === id)) err('duplicate-decision', 'Duplicate decision id ' + id)
    if (!OPEN.has(tag) && !CLOSED.has(tag)) err('bad-decision-tag', `${id}: tag must be acceptance, design, assumed or resolved (a question that affects neither is not asked)`)
    else if (OPEN.has(tag) && !body.includes('?')) err('question-needs-mark', `${id}: an open question must be a question`)
    else if (OPEN.has(tag) && !/\bdefault:\s*\S/i.test(body)) err('question-needs-default', `${id}: state the default that applies if unanswered`)
    decisions.push({ id, tag, text: body })
  }
  const openQuestions = decisions.filter(d => OPEN.has(d.tag))
  if (openQuestions.length > MAX_OPEN_QUESTIONS) err('too-many-questions', `At most ${MAX_OPEN_QUESTIONS} open questions, found ${openQuestions.length}`)

  const slices = []
  for (const s of bullets(sec.get('slices') ?? [])) {
    const m = /^(S\d+)\s*(\[working path\])?\s*Depends on:\s*([^|]+?)\s*\|\s*Path:\s*([^|]+?)\s*(?:\|\s*Blocked by:\s*([^|]+?)\s*)?(?:\|\s*Check:\s*(\S.*?))?\s*$/i.exec(s)
    if (!m) { err('bad-slice', 'Slice needs "S# Depends on: .. | Path: .. | Check: ..": ' + s); continue }
    const [, id, wp, deps, path, blocked, check] = m
    if (slices.some(x => x.id === id)) err('duplicate-slice', 'Duplicate slice id ' + id)
    const dependsOn = /^none$/i.test(deps) ? [] : deps.split(',').map(x => x.trim())
    const blockedBy = blocked ? blocked.split(',').map(x => x.trim()) : []
    slices.push({ id, workingPath: Boolean(wp), dependsOn, path, blockedBy, check: check?.trim() ?? '' })
  }
  if (sec.has('slices') && !slices.length) err('no-slices', 'Add at least one slice')
  slices.forEach((s, i) => {
    for (const d of s.dependsOn)
      if (!slices.slice(0, i).some(x => x.id === d)) err('bad-dependency', `${s.id} depends on ${d}, which is not an earlier slice`)
    // An observable behaviour is "input -> result". A layer or setup step has no arrow.
    if (!/(->|→)/.test(s.path) || s.path.split(/->|→/).some(part => !part.trim())) err('slice-not-observable', `${s.id}: Path must read "actor or input -> observable result"`)
    if (!s.check) err('slice-no-check', `${s.id}: name the check that proves this slice`)
    if (checks && s.check && !s.check.split(',').every(c => checks.has(c.trim()))) err('unknown-check', `${s.id}: check "${s.check}" is not in the trusted runner configuration`)
    for (const b of s.blockedBy) {
      if (!decisions.some(d => d.id === b)) err('unknown-decision', `${s.id} is blocked by unknown decision ${b}`)
      if (i === 0 && openQuestions.some(d => d.id === b)) err('working-path-blocked', `${s.id}: the working path cannot wait on open question ${b}`)
    }
  })
  if (slices.length && (!slices[0].workingPath || slices.slice(1).some(s => s.workingPath)))
    err('no-working-path', 'Exactly the first slice must be marked [working path]')

  return { ok: errors.length === 0, errors, glossary: [...terms], decisions, openQuestions, slices }
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const args = process.argv.slice(2), at = args.indexOf('--config')
  const configPath = at >= 0 ? args.splice(at, 2)[1] : null
  const path = args[0]
  if (!path || (at >= 0 && !configPath)) throw Error('Usage: node scripts/spec.mjs SPEC.md [--config trusted-runner.json]')
  const checks = configPath ? new Set((await import('./runner.mjs')).loadRunnerConfig(configPath, { worktree: process.cwd() }).checks.keys()) : undefined
  const r = lintSpec(readFileSync(path, 'utf8'), { checks })
  console.log(JSON.stringify({ ok: r.ok, errors: r.errors, openQuestions: r.openQuestions.map(d => d.id), slices: r.slices.map(s => s.id) }, null, 2))
  process.exitCode = r.ok ? 0 : 1
}
