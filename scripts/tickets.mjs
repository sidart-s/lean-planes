import { readdirSync, readFileSync } from 'node:fs'
import { join, posix } from 'node:path'
import { pathToFileURL } from 'node:url'
import { namesSecret } from '../hooks/lib.ts'
import { loadRunnerConfig } from './runner.mjs'

// Structured tickets (M6.2). Ticket text is data: it names check ids, never commands.
export const FIELDS = ['Depends on', 'Parallel-safe', 'Scope', 'Risk', 'Files likely touched', 'Hypothesis',
  'Expected behavior', 'Negative case', 'Failing test to write first', 'Verify']
const CHECK_ID = /^[a-z0-9][a-z0-9._-]*$/i
export const normId = id => { const m = /^T-0*(\d+)$/i.exec(String(id).trim()); return m ? 'T-' + String(Number(m[1])).padStart(3, '0') : null }

export function parseTicket(text) {
  const errors = []
  const err = (code, message) => errors.push({ code, message })
  const lines = text.split(/\r?\n/).map(s => s.trim())
  const titles = lines.filter(s => s.startsWith('# '))
  const tm = titles.length === 1 && /^# (T-\d+):\s+(\S.*)$/i.exec(titles[0])
  if (!tm) err('bad-title', 'Need exactly one title "# T-###: behavior"')
  const raw = {}
  for (const name of FIELDS) {
    const hits = lines.filter(s => s.toLowerCase().startsWith(name.toLowerCase() + ':'))
    if (hits.length > 1) err('duplicate-field', 'Repeated field: ' + name)
    const value = hits[0]?.slice(name.length + 1).trim()
    if (!value) { if (!hits.length || hits.length === 1) err('missing-field', 'Missing field: ' + name) } else raw[name] = value
  }
  const doneAt = lines.indexOf('Done when:')
  const criteria = []
  if (doneAt >= 0) for (const l of lines.slice(doneAt + 1)) { if (!l.startsWith('- ')) break; criteria.push(l.slice(2).trim()) }
  if (lines.filter(s => s === 'Done when:').length !== 1 || !criteria.length) err('no-criteria', 'Need one "Done when:" list with at least one criterion')

  const id = normId(tm?.[1] ?? '') ?? ''
  const dependsOn = !raw['Depends on'] || /^none$/i.test(raw['Depends on']) ? [] :
    raw['Depends on'].split(',').map(s => normId(s) ?? s.trim())
  const files = (raw['Files likely touched'] ?? '').split(',').map(p => p.trim().replaceAll('\\', '/')).filter(Boolean)
  const seen = new Set()
  for (const p of files) {
    if (p.startsWith('/') || /^[a-z]:/i.test(p) || p.split('/').includes('..') || posix.normalize(p) !== p || p.endsWith('/') || namesSecret(p) || seen.has(p.toLowerCase()))
      err('bad-path', 'Unsafe or repeated path: ' + p)
    seen.add(p.toLowerCase())
  }
  const scope = (raw.Scope ?? '').toLowerCase(), risk = (raw.Risk ?? '').toLowerCase()
  if (raw.Scope && !['small', 'broad'].includes(scope)) err('bad-value', 'Scope must be small or broad')
  if (raw.Risk && !['low', 'high', 'unclear'].includes(risk)) err('bad-value', 'Risk must be low, high or unclear')
  const parallel = (raw['Parallel-safe'] ?? '').split(/\s/)[0].toLowerCase()
  if (raw['Parallel-safe'] && !['yes', 'no'].includes(parallel)) err('bad-value', 'Parallel-safe must be yes or no')
  const verify = (raw.Verify ?? '').split(',').map(s => s.trim()).filter(Boolean)
  if (raw.Verify && !verify.length) err('missing-field', 'Missing field: Verify (no check id)')
  if (raw['Files likely touched'] && !files.length) err('missing-field', 'Missing field: Files likely touched (no path)')
  return { id, title: tm?.[2] ?? '', dependsOn, parallelSafe: parallel === 'yes', scope, risk, files,
    hypothesis: raw.Hypothesis ?? '', expected: raw['Expected behavior'] ?? '', negative: raw['Negative case'] ?? '',
    reproducer: raw['Failing test to write first'] ?? '', verify, criteria, errors }
}

// A cycle is reported as the path that closes it, so the author can see which edge to cut.
function findCycle(byId) {
  const state = new Map(), stack = []
  const visit = id => {
    state.set(id, 1); stack.push(id)
    for (const d of byId.get(id).dependsOn) {
      if (!byId.has(d)) continue
      if (state.get(d) === 1) return [...stack.slice(stack.indexOf(d)), d]
      if (!state.has(d)) { const c = visit(d); if (c) return c }
    }
    stack.pop(); state.set(id, 2)
    return null
  }
  for (const id of [...byId.keys()].sort()) if (!state.has(id)) { const c = visit(id); if (c) return c }
  return null
}

export function validateTickets(tickets, { checks } = {}) {
  const errors = tickets.flatMap(t => t.errors.map(e => ({ ...e, ticket: t.id || '?' })))
  const err = (code, message, ticket) => errors.push({ code, message, ticket })
  if (!tickets.length) err('no-tickets', 'No ticket files found')
  const byId = new Map()
  for (const t of tickets) {
    if (!t.id) continue
    if (byId.has(t.id)) err('duplicate-id', 'Duplicate ticket id ' + t.id, t.id)
    else byId.set(t.id, t)
  }
  for (const t of byId.values()) {
    for (const d of t.dependsOn) if (!byId.has(d)) err('unknown-dependency', `${t.id} depends on unknown ${d}`, t.id)
    for (const c of t.verify) {
      if (!CHECK_ID.test(c)) err('bad-check-id', `${t.id}: "${c}" is not a check id. Commands belong in the trusted runner configuration`, t.id)
      else if (checks && !checks.has(c)) err('unknown-check', `${t.id}: no check "${c}" in the trusted runner configuration`, t.id)
    }
  }
  const cycle = findCycle(byId)
  if (cycle) err('cycle', 'Dependency cycle: ' + cycle.join(' -> '), cycle[0])
  let order = []
  if (!cycle && !errors.some(e => e.code === 'unknown-dependency')) {
    const done = new Set()
    while (done.size < byId.size) {
      const next = [...byId.keys()].sort().find(id => !done.has(id) && byId.get(id).dependsOn.every(d => done.has(d)))
      done.add(next); order.push(next)
    }
  }
  // Two tickets not ordered by dependency may run side by side only if they share no file.
  const reach = id => { const seen = new Set(), go = x => { for (const d of byId.get(x)?.dependsOn ?? []) if (!seen.has(d)) { seen.add(d); go(d) } }; go(id); return seen }
  if (!cycle) {
    const ids = [...byId.keys()].sort()
    for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) {
      const [a, b] = [byId.get(ids[i]), byId.get(ids[j])]
      if (reach(a.id).has(b.id) || reach(b.id).has(a.id)) continue
      const shared = a.files.filter(f => b.files.map(x => x.toLowerCase()).includes(f.toLowerCase()))
      if (shared.length && (a.parallelSafe || b.parallelSafe))
        err('unsafe-parallel', `${a.id} and ${b.id} share ${shared[0]} but one is marked Parallel-safe: yes`, a.id)
    }
  }
  return { ok: errors.length === 0, errors, order }
}

export function readyTickets(tickets, done) {
  const finished = new Set(done.map(normId))
  return tickets.filter(t => t.id && !finished.has(t.id) && t.dependsOn.every(d => finished.has(d))).map(t => t.id).sort()
}

export function loadTickets(dir) {
  return readdirSync(dir).filter(f => /^T-\d+\.md$/i.test(f)).sort().map(f => {
    const ticket = parseTicket(readFileSync(join(dir, f), 'utf8'))
    if (ticket.id && normId(f.slice(0, -3)) !== ticket.id)
      ticket.errors.push({ code: 'filename-mismatch', message: f + ' contains ' + ticket.id })
    return ticket
  })
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const args = process.argv.slice(2)
  const opt = n => { const i = args.indexOf(n); return i < 0 ? undefined : args.splice(i, 2)[1] }
  const configPath = opt('--config'), done = opt('--done')
  const dir = args[0]
  if (!dir) throw Error('Usage: node scripts/tickets.mjs <tickets-dir> [--config runner.json] [--done T-001,T-002]')
  const config = configPath ? loadRunnerConfig(configPath, { worktree: process.cwd() }) : null
  const tickets = loadTickets(dir)
  const result = validateTickets(tickets, { checks: config ? new Set(config.checks.keys()) : undefined })
  console.log(JSON.stringify({ ok: result.ok, errors: result.errors, order: result.order,
    ready: result.ok ? readyTickets(tickets, done ? done.split(',') : []) : [], checksValidated: Boolean(config) }, null, 2))
  process.exitCode = result.ok ? 0 : 1
}
