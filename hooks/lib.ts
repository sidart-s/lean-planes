// Pure helpers: no `$` here, so tests can check them directly.
import type { Bucket, Identity, Dash, DashEntry, GuardState, RunRecord, SwarmAgent } from '../types'

export const PLUGIN = 'lean-planes'

export const PHASES = ['P1-baseline', 'P2-review', 'P3-explorers', 'P4-executors'] as const

/** 1..4 from a phase name or number; anything else is phase 1. */
export function phaseNo(phase: string): number {
  if (phase === 'P2-advisor') return 2
  const i = PHASES.findIndex(p => p === phase || p.startsWith(`${phase}-`) || p.startsWith(`P${phase}-`))
  return i < 0 ? 1 : i + 1
}

export function emptyRun(): RunRecord {
  return {
    id: '', startedAt: 0, phase: PHASES[0], cwd: '', branch: '', steps: 0, mainSteps: 0, models: {},
    reviewCalls: 0, reviewApproved: 0, reviewRevised: 0, reviewBlocked: 0, advisorCalls: 0, agentAdvisorCalls: 0, peakContext: 0, repeatFailures: 0,
    loopsBlocked: 0, readDenials: 0, guardAsks: 0, rejectedFindings: 0, haikuOver100k: 0, engineCostUsd: null, agentCalls: 0, observedAgents: [],
    alerts: [], lastWarnPercent: 0,
  }
}

export function emptyGuard(): GuardState {
  return { seen: {}, created: [], fails: {} }
}

// ---------- pricing ----------

/**
 * $ per million tokens: input, output, 5-minute cache write, 1-hour cache write, cache read.
 * Claude API list prices from platform.claude.com/docs/en/about-claude/pricing, read 2026-12-18.
 * Global standard inference only. Opus/Sonnet 5.5 cache reads are 0.05x.
 * The figure is an estimate for comparing phases, never a bill.
 */
const PRICES: Record<string, readonly [number, number, number, number, number]> = {
  opus: [4, 20, 5, 8, 0.2],
  sonnet: [2, 10, 2.5, 4, 0.1],
  haiku: [0.1, 0.5, 0.125, 0.2, 0.01],
  'haiku>100k': [0.5, 2.5, 0.625, 1, 0.05],
}

export function family(modelKey: string): string {
  const m = modelKey.toLowerCase()
  if (m.includes('haiku')) return m.endsWith('>100k') ? 'haiku>100k' : 'haiku'
  if (m.includes('sonnet')) return 'sonnet'
  if (m.includes('opus')) return 'opus'
  return 'other'
}

export function bucketCost(modelKey: string, b: Bucket): number | null {
  if (!/^claude-(?:sonnet-5-5|opus-5-5|haiku-5-5(?:>100k)?)$/i.test(modelKey)) return null
  const p = PRICES[family(modelKey)]
  if (!p || !tokenFields.every(k => Number.isSafeInteger(b[k]) && b[k] >= 0)) return null
  return (b.input * p[0] + b.output * p[1] + b.cacheWrite5m * p[2] + b.cacheWrite1h * p[3] + b.cacheRead * p[4]) / 1e6
}

const tokenFields = ['input', 'output', 'cacheRead', 'cacheWrite5m', 'cacheWrite1h'] as const

export function measure(run: RunRecord) {
  const gaps = new Set<string>()
  const tokens = emptyBucket()
  let subtotal = 0
  for (const [key, b] of Object.entries(run.models)) {
    const price = bucketCost(key, b)
    if (price === null) gaps.add('unpriced or invalid bucket')
    else subtotal += price
    for (const field of tokenFields) tokens[field] += b[field]
    tokens.requests += b.requests
  }
  if (!tokens.requests || tokens.requests !== run.steps) gaps.add('request usage')
  if (run.advisorCalls || run.agentAdvisorCalls) gaps.add('advisor')
  if (run.missingAgentUsage || (run.agentCalls ?? 0) > (run.observedAgents?.length ?? 0)) gaps.add('subagent')
  if (run.unknownWriteTokens) gaps.add('cache duration')
  const estimate = gaps.size ? null : subtotal
  const value = run.engineCostUsd
  // Before attempt IDs, zero was also the sentinel for absent engine telemetry.
  const engine = typeof value === 'number' && Number.isFinite(value) && value >= 0 &&
    (value !== 0 || run.attemptId) ? value : null
  const delta = engine === null || estimate === null ? null : engine - estimate
  return { tokens, unknownWriteTokens: run.unknownWriteTokens ?? 0, estimate, engine, delta, gaps: [...gaps] }
}

function total(values: (number | null)[]) {
  return values.some(v => v === null) ? null : values.reduce<number>((s, v) => s + v!, 0)
}

/** Haiku 5.5 bills a request whose prompt is over 100,000 tokens at 5x. */
export function bucketKey(model: string, promptTokens: number): string {
  return /haiku-5-5/i.test(model) && promptTokens > 100_000 ? `${model}>100k` : model
}

export function splitWrites(created: number, hour?: number | null) {
  if (hour == null || hour < 0 || hour > created)
    return { short: 0, long: 0, unknown: created }
  return { short: created - hour, long: hour, unknown: 0 }
}

export function emptyBucket(): Bucket {
  return { requests: 0, input: 0, output: 0, cacheRead: 0, cacheWrite5m: 0, cacheWrite1h: 0 }
}

// ---------- guards ----------

const SECRET = /(^|[\\/\s"'=:])(\.env(\.[\w.-]+)?|[\w.-]+\.(pem|key|pfx|p12)|id_(rsa|ed25519|ecdsa|dsa)|\.npmrc|\.pypirc|\.netrc|\.git-credentials|credentials(\.json)?|secrets?\.(json|ya?ml|toml))(?=$|[\s"';|&)<>])/gi
const NOT_SECRET = /\.(example|sample|template|dist)$/i

/** True when the text names a secrets file (`.env.example` and the like excepted). */
export function namesSecret(text: string): boolean {
  for (const m of text.matchAll(SECRET)) if (!NOT_SECRET.test(m[2] ?? '')) return true
  return false
}

export const FORCE_PUSH = /\bgit\s+push\b[^\n;|&]*\s(--force(-with-lease)?|-f)(\s|$)/i
export const DISCARD = /\bgit\s+(reset\b[^\n;|&]*--hard|clean\s+-\w*f\w*|checkout\s+--\s+\.|restore\s+(--\S+\s+)*\.)(\s|$)/i
const DELETE_VERB = /(^|[;&|(]\s*|&&\s*|\s)(rm|del|erase|rmdir|rd|Remove-Item|ri|unlink|git\s+rm)(\s+)/i
/** Commands that test, build or publish: these first need fresh reads of changed files. */
export const ACTS = /(^|[\s;&|(/])(test|tests|pytest|jest|vitest|mocha|tsc|cargo|mvn|gradle|gradlew|dotnet|make|ctest|ninja|go\s+(test|build|vet)|(npm|pnpm|yarn|bun)\s+(run\s+)?(test|build)|node\s+--test|git\s+push)(\s|$|;)/i

export function normCommand(cmd: string): string {
  return cmd.replace(/\s+/g, ' ').trim()
}

/** Path tokens after the first delete verb, quotes stripped, flags dropped. */
export function deleteTargets(cmd: string): string[] | undefined {
  const m = DELETE_VERB.exec(cmd)
  if (!m) return undefined
  const rest = cmd.slice(m.index + m[0].length).split(/[;&|]/)[0] ?? ''
  return rest
    .split(/\s+/)
    .map(t => t.replace(/^['"]|['"]$/g, ''))
    .filter(t => t && !t.startsWith('-') && !/^-(Recurse|Force|Path|LiteralPath)$/i.test(t))
}

/** One spelling per file: forward slashes, lower case (Windows paths are case-blind). */
export function normPath(p: string): string {
  return p.replace(/\\/g, '/').replace(/\/+$/, '').toLowerCase()
}

export function joinPath(root: string, rel: string): string {
  if (/^([a-z]:[\\/]|[\\/])/i.test(rel)) return rel
  return `${root.replace(/[\\/]+$/, '')}/${rel}`
}

/** Paths from `git status --porcelain` (renames give their new path; deletions skipped). */
export function porcelainPaths(out: string): string[] {
  return out
    .split('\n')
    .filter(l => l.length > 3 && !/^ ?D/.test(l.slice(0, 2)))
    .map(l => l.slice(3).split(' -> ').pop()!.replace(/^"|"$/g, '').trim())
}

// ---------- evidence gate for explorer reports ----------

/** path:line, a URL, or an explicit NOT FOUND. */
const EVIDENCE = /([\w.@~-]+[\\/])*[\w.@-]+\.[A-Za-z0-9]{1,8}:\d+|https?:\/\/\S+|\bNOT FOUND\b/
const FINDING = /^\s*([-*•]|\d+[.)])\s+/

/** Drops finding lines that carry no evidence; rejects the report if none is left. */
export function gateFindings(text: string): { text: string; dropped: number } {
  const lines = text.split('\n')
  const findings = lines.filter(l => FINDING.test(l))
  const bad = findings.filter(l => !EVIDENCE.test(l))
  if (findings.length === 0) {
    return EVIDENCE.test(text)
      ? { text, dropped: 0 }
      : { text: `[${PLUGIN}] Report rejected: it gives no path:line, URL or NOT FOUND. Ask again, narrower.`, dropped: 1 }
  }
  if (bad.length === 0) return { text, dropped: 0 }
  if (bad.length === findings.length) {
    return { text: `[${PLUGIN}] Report rejected: none of its ${bad.length} findings carries evidence (path:line, URL or NOT FOUND). Ask again, narrower.`, dropped: bad.length }
  }
  const kept = lines.filter(l => !(FINDING.test(l) && !EVIDENCE.test(l)))
  return { text: `${kept.join('\n')}\n[${PLUGIN}] Dropped ${bad.length} finding(s) with no evidence.`, dropped: bad.length }
}

// ---------- the rules the model reads ----------

export function graderText(phase: number, grader: string, attemptId: string): string {
  return `- Grader for bug-fix tasks (run on the task branch): powershell -NoProfile -ExecutionPolicy Bypass -File "${grader}"${attemptId ? ` -ExperimentId ${PHASES[phase - 1]} -AttemptId ${attemptId}` : ""} -Target "<reproducer test command>" -Suite "<suite command>" [-Lint "<lint command>"]`
}

export function rulesText(phase: number, _legacy: boolean, grader = "", attemptId = "", compact = false, limit = 3): string {
  const r = compact ? [
    'Lean explorers follow their own instructions. Main session: only writer, one task. Never switch models mid-session.',
    'Never print, copy or log secrets. Re-read possibly changed files before acting. If a command fails twice, change approach.',
    'High context: run lean-planes:handoff for STATE.md and ask the user to /clear.',
    'Report commands, results, task acceptance checks and anything unverified. Tests alone are insufficient. Bug fixes: request /lean grader on the task branch.',
  ] : [
    `# ${PLUGIN} working rules (phase ${PHASES[phase - 1]})`,
    'Lean explorer subagents: ignore this section; follow your own instructions.',
    '- You are the only writer of code and files in this session. One task per session.',
    "- Don't switch models mid-session (it drops the prompt cache): ask the user to start a new session instead.",
    "- Done needs evidence: the commands you ran and their results, plus the task's own check (the ticket's Acceptance, or the grader). Green tests alone are not done. Say plainly what you could not verify.",
    '- If the same command fails twice, change approach before trying it a third time.',
    `- When told context is high, run the ${PLUGIN}:handoff skill (it writes STATE.md), then ask the user to /clear.`,
    '- Re-read a file before acting on it if it may have changed since you last read it.',
    "- Never print, copy or log a secret's value.",
  ]
  if (grader && !compact) r.push(graderText(phase, grader, attemptId))
  if (phase >= 2) {
    r.push(`- Use ${PLUGIN}:opus-reviewer read-only for security, architecture, data loss or broad changes before locking the plan and before declaring done. Escalate when the same error has appeared twice or acceptance checks remain unresolved. For routine work verify locally. Limit ${limit} review attempts per session. Start the agent description with plan, retry or final. Send checkpoint, acceptance criteria, paths and evidence gaps only. Verify citations. REVISE needs fixes and retesting. BLOCK, invalid or unavailable review means report unverified and hand off. Never use the built-in advisor.`)
  }
  if (phase >= 3) {
    r.push(
      `- Exploration: for any search that would read more than ~3 files, delegate to ${PLUGIN}:haiku-search (where/what is X), ${PLUGIN}:haiku-grep (every occurrence of X) or ${PLUGIN}:haiku-docs (external docs). Give each one narrow question.`,
      '- Trust only findings that carry path:line, a URL, or NOT FOUND. Verify any finding you build on before you edit.',
    )
  }
  if (phase >= 4) {
    r.push('- Tickets marked "parallel-safe: yes" may be run by the user as separate Haiku sessions. Do not start them yourself.')
  }
  return r.join('\n')
}

// ---------- report ----------

export type Grade = Partial<Identity> & { branch: string; pass: boolean; level?: 'partial' | 'full'; repo?: string; ts?: string }

function repoKey(path: string): string {
  return /^[a-z]:[\\/]|^\\\\/i.test(path) ? normPath(path) : path.replace(/\/+$/, '')
}

const modern = (x: Partial<Identity>) =>
  [x.repoId, x.experimentId, x.taskId, x.attemptId].some(v => v !== undefined)

function identity(x: Partial<Identity>) {
  if (x.repoId && x.taskId && x.experimentId && x.attemptId)
    return JSON.stringify([repoKey(x.repoId), x.taskId, x.experimentId, x.attemptId])
}

export function gradeBadge(run: RunRecord, raw: string, edit: number, now: number): NonNullable<Dash['grade']> {
  const key = identity(run)
  if (!key) return 'unknown'
  let verdict: boolean | undefined
  let latest = 0
  for (const line of raw.split(/\r?\n/)) {
    if (!line.trim()) continue
    try {
      const g = JSON.parse(line.trim()) as Grade
      if (g?.attemptId !== run.attemptId || identity(g) !== key || g.branch !== run.branch) continue
      const at = typeof g.ts === 'string' ? Date.parse(g.ts) : NaN
      if (!Number.isFinite(at) || at > now || typeof g.pass !== 'boolean' ||
          (g.level !== undefined && g.level !== 'full') ||
          (verdict !== undefined && verdict !== g.pass)) return 'unknown'
      latest = Math.max(latest, at)
      verdict = g.pass
    } catch { return 'unknown' }
  }
  if (verdict === undefined) return 'unknown'
  if (latest < run.startedAt || latest <= edit) return 'stale'
  return verdict ? 'passed' : 'failed'
}

export function agentBadge(agents: SwarmAgent[], now: number): string {
  const open = agents.filter(a => a.status === 'running')
  const stale = open.filter(a => now - a.at >= 600_000).length
  const failed = agents.filter(a => a.status === 'failed').length
  return [`${open.length - stale} running`, stale && `${stale} stale`, failed && `${failed} failed`].filter(Boolean).join(' · ')
}

/** Never infer a modern attempt from a branch. Conflicting evidence fails closed. */
export function outcomes(runs: RunRecord[], grades: Grade[]) {
  const matches = runs.map(() => new Set<boolean>())
  const ambiguous = new Set<number>()
  const index = new Map<string, number[]>()
  function add(key: string, i: number) {
    const group = index.get(key) ?? []
    group.push(i)
    index.set(key, group)
  }
  runs.forEach((r, i) => {
    const key = identity(r)
    if (key) add(key, i)
    else if (!modern(r) && r.branch) {
      add(JSON.stringify([r.branch]), i)
      add(JSON.stringify([r.branch, repoKey(r.cwd)]), i)
    }
  })
  for (const g of grades) {
    if (!g || typeof g.pass !== 'boolean' || (g.pass && g.level === 'partial')) continue
    if (g.repoId !== undefined && typeof g.repoId !== 'string') continue
    if (g.repo !== undefined && typeof g.repo !== 'string') continue
    const key = modern(g) ? identity(g)
      : JSON.stringify(g.repo ? [g.branch, repoKey(g.repo)] : [g.branch])
    if (!key) continue
    const candidates = index.get(key) ?? []
    if (candidates.length === 1) matches[candidates[0]!]!.add(g.pass)
    else for (const i of candidates) ambiguous.add(i)
  }
  return matches.map((m, i) => ambiguous.has(i) || m.size > 1 ? 'unknown'
    : m.has(true) ? 'passed' : m.has(false) ? 'failed' : 'ungraded')
}

export function p90(xs: number[]): number {
  if (xs.length === 0) return 0
  const s = [...xs].sort((a, b) => a - b)
  return s[Math.min(s.length - 1, Math.floor(0.9 * (s.length - 1)))] ?? 0
}

export const usd = (n: number | null) => n === null ? "unknown" : `$${n.toFixed(2)}`
const k = (n: number) => `${Math.round(n / 1000)}k`

export function reportData(runs: RunRecord[], grades: Grade[], merged: Set<string>, currentRepo = '') {
  const active = runs.filter(r => r.steps > 0)
  const results = outcomes(active, grades)
  const attempts = active.map((r, i) => ({
    review: {
      calls:r.reviewCalls ?? 0, approved:r.reviewApproved ?? 0, revised:r.reviewRevised ?? 0,
      blocked:r.reviewBlocked ?? 0, last:r.reviewLast ?? null, lastMs:r.reviewMs ?? null,
      checkpoint:r.reviewReason ?? null,
    },
    repoId: r.repoId || r.cwd, taskId: r.taskId || r.branch || r.id,
    experimentId: r.experimentId || r.phase, attemptId: r.attemptId || r.id,
    branch: r.branch, outcome: results[i]!, ...measure(r),
  }))
  const phases = new Set(attempts.map(a => a.experimentId))
  const known: readonly string[] = PHASES
  const order = [...known.filter(p => phases.has(p)), ...[...phases].filter(p => !known.includes(p))]
  const summary = order.map(phase => {
    const rows = attempts.filter(a => a.experimentId === phase)
    const rs = active.filter(r => (r.experimentId || r.phase) === phase)
    const tasks = new Set<string>()
    const successes = new Set<string>()
    const merges = new Set<string>()
    const tokens = emptyBucket()
    for (const a of rows) {
      const repo = repoKey(a.repoId)
      const key = JSON.stringify([repo, a.taskId])
      tasks.add(key)
      if (a.outcome === 'passed') successes.add(key)
      if ((repo === repoKey(currentRepo) || repo + '/.git' === repoKey(currentRepo)) && merged.has(a.branch))
        merges.add(key)
      for (const field of tokenFields) tokens[field] += a.tokens[field]
      tokens.requests += a.tokens.requests
    }
    const estimate = total(rows.map(a => a.estimate))
    const engine = total(rows.map(a => a.engine))
    const per = (n: number) => n && estimate !== null ? estimate / n : null
    const families: Record<string, number> = {}
    if (estimate !== null) {
      for (const r of rs) for (const [model, b] of Object.entries(r.models)) {
        const name = family(model)
        families[name] = (families[name] ?? 0) + bucketCost(model, b)!
      }
    }
    return {
      phase, sessions: rows.length, tasks: tasks.size, passed: successes.size, merged: merges.size,
      tokens, unknownWriteTokens: rows.reduce((s, a) => s + a.unknownWriteTokens, 0),
      estimate, engine, delta: estimate === null || engine === null ? null : engine - estimate,
      gaps: [...new Set(rows.flatMap(a => a.gaps))], families,
      costPerPassed: per(successes.size), costPerMerged: per(merges.size),
      reviewsPerTask: rs.reduce((s, r) => s + (r.reviewCalls ?? 0), 0) / tasks.size,
      advisorPerTask: rs.reduce((s, r) => s + r.advisorCalls, 0) / tasks.size,
      retriesPerTask: (rows.length - tasks.size) / tasks.size,
      repeatFailures: rs.reduce((s, r) => s + r.repeatFailures, 0),
      p90Peak: p90(rs.map(r => r.peakContext)),
      haikuOver100k: rs.reduce((s, r) => s + r.haikuOver100k, 0),
    }
  })
  return { runs, grades, attempts, summary }
}

export function reportText(...args: Parameters<typeof reportData>): string {
  return renderReport(reportData(...args))
}

export function renderReport({ summary, attempts }: ReturnType<typeof reportData>): string {
  if (!summary.length) return 'No sessions recorded yet. Work a task, then run /lean report again.'
  const out = [
    '| Phase | Sessions | Tasks | Passed | Merged | Est. cost | Engine cost | Cost/passed | Cost/merged | Reviews/task | Legacy advisor/task | Retries/task | p90 peak ctx | Haiku >100k |',
    '|---|---|---|---|---|---|---|---|---|---|---|---|---|---|',
  ]
  for (const r of summary) {
    const cells = [r.phase, r.sessions, r.tasks, r.passed, r.merged, usd(r.estimate), usd(r.engine),
      r.passed ? usd(r.costPerPassed) : 'n/a', r.merged ? usd(r.costPerMerged) : 'n/a',
      r.reviewsPerTask.toFixed(1), r.advisorPerTask.toFixed(1), r.retriesPerTask.toFixed(1), k(r.p90Peak), r.haikuOver100k]
    out.push(`| ${cells.join(' | ')} |`)
  }
  out.push('', 'Observed tokens and cost coverage', '')
  for (const r of summary) {
    const t = r.tokens
    const split = Object.entries(r.families).map(([f, c]) => `${f} ${r.estimate ? Math.round(100*c/r.estimate) : 0}%`)
    out.push(`- ${r.phase} · input ${t.input} · write 5m ${t.cacheWrite5m} · write 1h ${t.cacheWrite1h} · write unknown ${r.unknownWriteTokens} · read ${t.cacheRead} · output ${t.output} · repeated command failures ${r.repeatFailures}`,
      `  · engine minus estimate ${usd(r.delta)} · ${r.gaps.length ? 'incomplete, missing ' + r.gaps.join(', ') : split.join(', ')}`)
  }
  out.push('', 'Attempts', '')
  for (const a of attempts) {
    out.push(`- ${a.experimentId} · ${a.repoId} · ${a.branch} · ${a.attemptId} · ${a.outcome} · ${usd(a.estimate)}${a.gaps.length ? ' · missing ' + a.gaps.join(', ') : ''}`)
  }
  out.push('', 'API and engine estimates are independent. Unknown costs are excluded from comparison.',
    'Each task counts once per repository and experiment. All attempts contribute cost. Merged reflects current repository state.')
  return out.join('\n')
}

// ---------- dashboard ----------

export function emptyDash(): Dash {
  const t = () => ({ code: 0, model: 0 })
  return { log: [], swarm: {}, file: t(), tool: t(), retry: t(), advisorRead: 0, lastAdvisorAt: 0, lead: { model: '', effort: '' } }
}

export function pushLog(log: DashEntry[], entry: DashEntry): DashEntry[] {
  return [...log, entry].slice(-40)
}

/** A text bar: filled share of width, as block characters. */
export function meter(part: number, whole: number, width: number): string {
  const n = whole > 0 ? Math.round((width * part) / whole) : 0
  return '█'.repeat(n) + '░'.repeat(Math.max(0, width - n))
}

export function clock(ms: number): string {
  const d = new Date(ms)
  return [d.getHours(), d.getMinutes(), d.getSeconds()].map(n => String(n).padStart(2, '0')).join(':')
}

export const kTokens = (n: number) => (n >= 10_000 ? `${Math.round(n / 1000)}k` : String(n))

/** A whole-file Read this large is redirected to Grep or a ranged Read. */
export function bigRead(sizeBytes: number, threshold: number): boolean {
  return sizeBytes > threshold
}

/**
 * Marks the oldest running agent of this type finished, when its report comes in.
 * The Agent tool can return before a backgrounded agent ends, so the report,
 * not the tool's return, is what says it is done. Undefined when none is running.
 */
export function finishSwarm(swarm: Record<string, SwarmAgent>, type: string, ended: 'completed' | 'failed' | 'stopped', now: number): { id: string; agent: SwarmAgent } | undefined {
  const running = Object.entries(swarm).filter(([, a]) => a.type === type && a.status === 'running').sort((a, b) => a[1].at - b[1].at)
  const first = running[0]
  if (!first) return undefined
  const [id, agent] = first
  return { id, agent: { ...agent, status: ended === 'completed' ? 'done' : 'failed', at: now } }
}

export function reviewRoute(phase: number, calls: number, limit: number) {
  return phase < 2 ? 'off' : calls >= limit ? 'limit' : 'ready'
}

export function parseReview(raw: string) {
  if (typeof raw !== 'string' || raw.length > 8192) return 'INVALID'
  try {
    const v = JSON.parse(raw)
    const printable = (s: unknown) => typeof s === 'string' && /^[ -~]{1,240}$/.test(s) && s.trim().length > 0
    if (!v || Object.keys(v).length !== 3 || !['APPROVE','REVISE','BLOCK'].includes(v.verdict) ||
        !['low','medium','high'].includes(v.risk) || !Array.isArray(v.findings) ||
        v.findings.length < 1 || v.findings.length > 3) return 'INVALID'
    for (const f of v.findings) {
      if (!f || Object.keys(f).length !== 3 || !printable(f.file) || !printable(f.reason) ||
          /[:\\]/.test(f.file) || f.file.split('/').some((p: string) => !p.trim() || p === '.' || p === '..') ||
          !Number.isSafeInteger(f.line) || f.line < 1) return 'INVALID'
    }
    return v.verdict as 'APPROVE' | 'REVISE' | 'BLOCK'
  } catch { return 'INVALID' }
}

export function reserveReview(run: RunRecord, limit: number, now: number, description = ''): RunRecord | null {
  if (run.reviewStarted != null || reviewRoute(phaseNo(run.phase),run.reviewCalls ?? 0,limit) !== 'ready') return null
  return {...run, reviewStarted:now, reviewDirty:false, reviewCalls:(run.reviewCalls ?? 0)+1,
    reviewReason:/^(plan|retry|final)\b/i.exec(description)?.[1]?.toLowerCase() ?? 'other', reviewLast:'running'}
}

export function finishReview(run: RunRecord, verdict: string, now: number): RunRecord {
  if (run.reviewStarted == null) return run
  const last = run.reviewDirty && verdict === 'APPROVE' ? 'stale' : verdict
  return {...run, reviewLast:last, reviewMs:Math.max(0,now-run.reviewStarted), reviewStarted:undefined,
    reviewApproved:(run.reviewApproved ?? 0)+Number(last === 'APPROVE'),
    reviewRevised:(run.reviewRevised ?? 0)+Number(last === 'REVISE'),
    reviewBlocked:(run.reviewBlocked ?? 0)+Number(['BLOCK','INVALID','failed'].includes(last))}
}

// An upstream hook can consume a report. The host can also withhold clearance.
export function reportVerdict(status: string, report: {text?:string, review?:string, consumed?:string}) {
  if (status !== 'completed' || report.consumed !== undefined || !report.text) return 'INVALID'
  if (report.review !== undefined && !['cleared','none','off'].includes(report.review)) return 'INVALID'
  return parseReview(report.text)
}

// Claude lists agents and resolves a named agent at dispatch through the same
// hook. Keep the reserved agent visible. reserveReview rejects a second caller.
export function offerReviewer(r: RunRecord, limit: number) {
  return phaseNo(r.phase) >= 2 && (r.reviewStarted != null || (r.reviewCalls ?? 0) < limit)
}
