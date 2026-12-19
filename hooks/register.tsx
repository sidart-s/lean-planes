import { paneColors } from './skin'
import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import type { Dash, GuardState, RunRecord, SwarmAgent } from '../types'
import {
  ACTS, DISCARD, FORCE_PUSH, PHASES, PLUGIN, bigRead, clock, emptyDash, kTokens, meter, pushLog, measure, splitWrites, usd, bucketKey, deleteTargets, emptyBucket, emptyGuard, emptyRun,
  gateFindings, joinPath, finishSwarm, namesSecret, normCommand, normPath, phaseNo, porcelainPaths, reportData, renderReport, graderText, rulesText,
  agentBadge, gradeBadge, reportVerdict, offerReviewer, reviewRoute, reserveReview, finishReview,
} from './lib'
import type { Grade } from './lib'

// Both atoms outlive a reload of this module but not the session.
const runAtom = atom({ plugin: 'lean-planes', key: 'run' } as const, emptyRun(), { shape: 'run-1' })
const guardAtom = atom({ plugin: 'lean-planes', key: 'guard' } as const, emptyGuard(), { shape: 'guard-1' })
const dashAtom = atom({ plugin: 'lean-planes', key: 'dash' } as const, emptyDash(), { shape: 'dash-2' })

const PANE = 'lean-dashboard'
type Lane = 'file' | 'tool' | 'retry'

/** Counts one decision: settled by a rule in code, or left to the model. */
async function tally($: EngineInterface, lane: Lane, by: 'code' | 'model', note?: string): Promise<void> {
  await update($, dashAtom, d => ({
    ...d,
    [lane]: { ...d[lane], [by]: d[lane][by] + 1 },
    log: note ? pushLog(d.log, { at: Date.now(), lane: 'rules', text: note }) : d.log,
  }))
}

async function logDash($: EngineInterface, lane: 'rules' | 'review' | 'advisor' | 'swarm' | 'guard', text: string): Promise<void> {
  await update($, dashAtom, d => ({ ...d, log: pushLog(d.log, { at: Date.now(), lane, text }) }))
}

async function setAgent($: EngineInterface, id: string, agent: SwarmAgent, note: string): Promise<void> {
  await update($, dashAtom, d => {
    const swarm = { ...d.swarm, [id]: agent }
    const ids = Object.keys(swarm)
    if (ids.length > 12) for (const old of ids.slice(0, ids.length - 12)) delete swarm[old]
    return { ...d, swarm, log: pushLog(d.log, { at: Date.now(), lane: 'swarm', text: note }) }
  })
}

const shortType = (t: string) => t.replace(/^lean-planes:/, '')

const SECTION = `${PLUGIN}:rules`
const EXPLORER = /^lean-planes:haiku-/
const SHELL = /^(Bash|PowerShell)$/

type Options = {
  contextBudgetTokens: number
  compactRules: boolean
  warnPercent: number
  loopLimit: number
  maxReviewsPerTask: number
  mergeBase: string
  bigReadBytes: number
  cockpitSkin: string
  openPaneOnStart: boolean
}

function readOptions(o: Record<string, unknown> | undefined): Options {
  const num = (v: unknown, d: number) => (typeof v === 'number' && v > 0 ? v : d)
  return {
    contextBudgetTokens: num(o?.contextBudgetTokens, 200_000),
    compactRules: o?.compactRules === true,
    warnPercent: num(o?.warnPercent, 45),
    loopLimit: num(o?.loopLimit, 3),
    maxReviewsPerTask: Math.min(10, Math.max(1, Math.floor(num(o?.maxReviewsPerTask, 3)))),
    mergeBase: typeof o?.mergeBase === 'string' && o.mergeBase ? o.mergeBase : 'origin/main',
    bigReadBytes: num(o?.bigReadBytes, 120_000),
    cockpitSkin: typeof o?.cockpitSkin === 'string' && /^[a-z]{1,24}$/.test(o.cockpitSkin) ? o.cockpitSkin : 'midnight',
    openPaneOnStart: typeof o?.openPaneOnStart === 'boolean' ? o.openPaneOnStart : true,
  }
}

const newId = () =>
  typeof crypto.randomUUID === 'function' ? crypto.randomUUID() : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`

async function git($: EngineInterface, args: string[], cwd: string): Promise<string> {
  const r = await $.process.run(['git', ...args], { cwd, timeoutMs: 10_000 })
  return r.exitCode === 0 ? r.stdout.replace(/\s+$/, '') : ''
}

const reviewer = (name: unknown) => name === `${PLUGIN}:opus-reviewer` || name === 'opus-reviewer'
function route(r: RunRecord, opt: Options) {
  if (r.reviewStarted != null) return 'busy'
  return reviewRoute(phaseNo(r.phase), r.reviewCalls ?? 0, opt.maxReviewsPerTask)
}

async function storedPhase($: EngineInterface) {
  const stored = await $.store.get('phase')
  if (stored === 'P2-advisor') return PHASES[1]
  return PHASES.find(name => name === stored) ?? PHASES[0]
}

/** /clear replaces all session atoms without firing session.start. */
async function startRun($: EngineInterface, cwd?: string): Promise<RunRecord> {
  const cur = await read($, runAtom)
  if (cur.id) return cur
  cwd ??= await $.session.cwd()
  const phase = await storedPhase($)
  const id = newId()
  const branch = await git($, ['branch', '--show-current'], cwd).catch(() => '')
  const repoId = await git($, ['rev-parse', '--path-format=absolute', '--git-common-dir'], cwd).catch(() => '')
  const taskId = (await $.env.get('LEAN_PLANES_TASK_ID')) || branch
  const run: RunRecord = {
    ...emptyRun(),
    id, attemptId: id, repoId, experimentId: phase, taskId,
    startedAt: Date.now(),
    phase,
    cwd,
    branch,
  }
  return update($, runAtom, r => r.id ? r : run)
}

async function flush($: EngineInterface): Promise<RunRecord> {
  const run = await read($, runAtom)
  if (!run.id) return run
  const usage = await $.session.usage().catch(() => undefined)
  const engineCostUsd = usage?.cost?.usd ?? null
  const next = await update($, runAtom, r => ({ ...r, engineCostUsd }))
  await $.store.set(`run:${run.id}`, next)
  return next
}

async function contextPercent($: EngineInterface, opt: Options): Promise<number> {
  const u = await $.session.usage()
  return Math.round((100 * (u.context.tokens ?? 0)) / opt.contextBudgetTokens)
}

async function showStatus($: EngineInterface, opt: Options): Promise<void> {
  const run = await read($, runAtom)
  const pct = await contextPercent($, opt).catch(() => 0)
  const reviews = phaseNo(run.phase) >= 2 ? ` · reviews ${run.reviewCalls ?? 0}/${opt.maxReviewsPerTask}` : ''
  const warn = pct >= opt.warnPercent ? ' · HANDOFF: STATE.md, then /clear' : ''
  $.ui.status(`${run.phase} · ctx ${pct}%${reviews} · loops ${run.loopsBlocked}${warn}`)
}

async function alertOnce($: EngineInterface, key: string, text: string): Promise<void> {
  const run = await read($, runAtom)
  if (run.alerts.includes(key)) return
  await update($, runAtom, r => ({ ...r, alerts: [...r.alerts, key] }))
  $.ui.toast(`${PLUGIN}: ${text}`)
}

async function markSeen($: EngineInterface, path: string): Promise<void> {
  const key = normPath(path)
  await update($, guardAtom, g => {
    const seen = { ...g.seen, [key]: Date.now() }
    const keys = Object.keys(seen)
    if (keys.length > 2000) for (const old of keys.slice(0, keys.length - 2000)) delete seen[old]
    return { ...g, seen }
  })
}

/** Files git reports changed whose latest version this session hasn't read. */
async function staleFiles($: EngineInterface, cwd: string): Promise<{ list: string[]; more: number }> {
  const root = await git($, ['rev-parse', '--show-toplevel'], cwd)
  if (!root) return { list: [], more: 0 }
  const paths = porcelainPaths(await git($, ['status', '--porcelain', '--untracked-files=normal'], root))
  const guard = await read($, guardAtom)
  const stale: string[] = []
  for (const rel of paths) {
    const full = joinPath(root, rel)
    const stat = await $.fs.stat(full, { resolve: true }).catch(() => undefined)
    if (!stat || stat.kind !== 'file') continue
    const seenAt = guard.seen[normPath(full)]
    if (seenAt === undefined || stat.mtimeMs > seenAt + 2000) stale.push(rel)
  }
  return { list: stale.slice(0, 10), more: Math.max(0, stale.length - 10) }
}

/** Our own verdict on a call, or undefined to leave it to the engine. */
async function judge($: EngineInterface, tool: string, input: Record<string, unknown>, opt: Options) {
  const run = await read($, runAtom)
  if (tool === 'Agent' && reviewer(input.subagent_type)) {
    const state = route(run, opt)
    if (state !== 'ready') return {decision:'deny' as const,
      reason:`Review ${run.reviewStarted ? 'in progress' : state}. Report pending evidence and hand off if needed.`}
  }
  const path = String(input.file_path ?? input.path ?? input.notebook_path ?? '')
  const cmd = SHELL.test(tool) ? String(input.command ?? '') : ''
  const pattern = String(input.pattern ?? input.glob ?? '')

  if (namesSecret(path) || namesSecret(cmd) || (tool === 'Glob' && namesSecret(pattern))) {
    return { decision: 'ask' as const, reason: `${PLUGIN}: this looks like a secrets file. Allow only if it's needed; its values must not be printed or logged.` }
  }
  if (tool === 'Read' && path && input.limit === undefined && input.offset === undefined) {
    const stat = await $.fs.stat(path, { resolve: true }).catch(() => undefined)
    if (stat && stat.kind === 'file' && bigRead(stat.size, opt.bigReadBytes)) {
      const kb = Math.round(stat.size / 1024)
      await tally($, 'tool', 'code', `which tool → Grep or ranged Read (${kb} KB file)`)
      const explorer = phaseNo(run.phase) >= 3 ? `, or ask ${PLUGIN}:haiku-search` : ''
      return { decision: 'deny' as const, reason: `${PLUGIN}: this file is ${kb} KB (about ${Math.round(stat.size / 4000)}k tokens). Grep for what you need, or Read it with offset and limit (400 lines at most)${explorer}.` }
    }
    await tally($, 'tool', 'model')
  }
  if (!cmd) return undefined
  if (FORCE_PUSH.test(cmd)) return { decision: 'ask' as const, reason: `${PLUGIN}: force-push rewrites remote history.` }
  if (DISCARD.test(cmd)) return { decision: 'ask' as const, reason: `${PLUGIN}: this discards uncommitted work.` }

  const targets = deleteTargets(cmd)
  if (targets) {
    const guard = await read($, guardAtom)
    const existing: string[] = []
    for (const t of targets) {
      const full = joinPath(run.cwd, t)
      if (await $.fs.exists(full).catch(() => false)) existing.push(full)
    }
    const preExisting = existing.filter(f => !guard.created.includes(normPath(f)))
    if (existing.length === 0 || preExisting.length > 0) {
      return { decision: 'ask' as const, reason: `${PLUGIN}: this deletes files that existed before this session${preExisting.length ? `: ${preExisting.slice(0, 5).join(', ')}` : ' (or targets it could not resolve)'}.` }
    }
  }

  const guard = await read($, guardAtom)
  const fails = guard.fails[normCommand(cmd)] ?? 0
  if (fails >= 1 && fails < opt.loopLimit) await tally($, 'retry', 'model')
  if (fails >= opt.loopLimit) {
    await update($, runAtom, r => ({ ...r, loopsBlocked: r.loopsBlocked + 1 }))
    await tally($, 'retry', 'code', `retry or stop → stop (failed ${fails}x): ${normCommand(cmd).slice(0, 40)}`)
    const hint = route(run, opt) !== 'ready' ? `run the ${PLUGIN}:handoff skill and tell the user`
      : `consult ${PLUGIN}:opus-reviewer`
    return { decision: 'deny' as const, reason: `${PLUGIN}: this exact command has failed ${fails} times in a row. Don't retry it: ${hint}, or change approach.` }
  }

  if (ACTS.test(cmd)) {
    const { list, more } = await staleFiles($, run.cwd)
    if (list.length === 0) await tally($, 'file', 'model')
    if (list.length > 0) {
      await update($, runAtom, r => ({ ...r, readDenials: r.readDenials + 1 }))
      await tally($, 'file', 'code', `which file → read first: ${list.slice(0, 3).join(', ')}`)
      return {
        decision: 'deny' as const,
        reason: `${PLUGIN}: these changed since you last read them: ${list.join(', ')}${more ? ` and ${more} more` : ''}. Read them (or run git diff) before you test, build or push.`,
      }
    }
  }
  return undefined
}

export const register: Register = (on, options) => {
  const opt = readOptions(options as Record<string, unknown> | undefined)

  on('session.start', async ($, e, next) => {
    try {
      await $.command.register({
        name: 'lean',
        description: 'lean-planes: status | grader | pane | report | phase <P1..P4> | export | reset',
      })
      const run = await startRun($, e.cwd)
      const raw = await $.fs.read(`${$.plugin.root}/themes/lean-${opt.cockpitSkin}.json`).catch(() => '')
      await update($, dashAtom, d => ({ ...d, colors:paneColors(raw) }))
      // The dashboard opens by itself, so it never depends on typing /lean pane.
      if (opt.openPaneOnStart && e.isInteractive) void $.ui.open({ id: PANE, title: 'lean-planes' }).catch(() => undefined)
      await showStatus($, opt)
    } catch {
      // Measuring must never stop a session.
    }
    return next(e)
  })

  // The working rules, written for the phase this session started in.
  on('prompt.compose', async ($, e, next) => {
    const composed = await next(e)
    const run = await startRun($)
    const section = { id: SECTION, text: rulesText(phaseNo(run.phase), false, `${$.plugin.root}/scripts/grade.ps1`, run.attemptId, opt.compactRules, opt.maxReviewsPerTask), scope: 'session' as const }
    return { sections: [...composed.sections.filter(s => s.id !== SECTION), section] }
  })

  // Guards. Fail open: a hook that throws is skipped and the engine's own verdict stands.
  on('tool.check', async ($, e, next) => {
    const verdict = await next(e)
    if (verdict.decision === 'deny') return verdict
    const ours = await judge($, e.tool, (e.input ?? {}) as Record<string, unknown>, opt)
    if (ours) {
      if (ours.decision === 'ask') await update($, runAtom, r => ({ ...r, guardAsks: r.guardAsks + 1 }))
      await logDash($, 'guard', `${ours.decision}: ${ours.reason.replace(`${PLUGIN}: `, '').slice(0, 60)}`)
    }
    return ours ?? verdict
  })

  // What ran: reads and writes, new files, and runs of failures per command.
  on('tool.call', async ($, e, next) => {
    const input = e as unknown as Record<string, unknown>
    const tool = String(e.tool)
    if (tool === 'Agent') {
      const id = String(input.tool_use_id ?? Date.now())
      const type = shortType(String(input.subagent_type ?? 'general-purpose'))
      const description = String(input.description ?? '').slice(0, 40)
      await setAgent($, id, { type, description, status: 'running', at: Date.now() }, `${type} started: ${description}`).catch(() => undefined)
      const ran = await next(e)
      // Done is marked by agent.report: a backgrounded agent is still running here.
      if (ran.deny !== undefined || ran.isError === true) {
        await setAgent($, id, { type, description, status: 'failed', at: Date.now() }, `${type} failed`).catch(() => undefined)
      } else {
        await update($, runAtom, r => ({ ...r, agentCalls: (r.agentCalls ?? 0) + 1 })).catch(() => undefined)
      }
      return ran
    }
    const path = typeof input.file_path === 'string' ? input.file_path : typeof input.notebook_path === 'string' ? input.notebook_path : ''
    const isNew = tool === 'Write' && path !== '' && !(await $.fs.exists(path).catch(() => true))

    const ran = await next(e)
    try {
      if (ran.deny !== undefined) return ran
      const failed = ran.isError === true
      if (!failed && /^(Edit|MultiEdit|Write|NotebookEdit)$/.test(tool)) {
        await update($, runAtom, r => r.reviewStarted ? {...r, reviewDirty:true} : r.reviewLast === 'APPROVE' ? {...r, reviewLast:'stale'} : r)
        await update($, dashAtom, d => ({
          ...d, lastEdit: Date.now(), grade: d.grade && d.grade !== 'unknown' ? 'stale' as const : 'unknown' as const,
        }))
      }
      if (path && !failed && /^(Read|Edit|MultiEdit|Write|NotebookEdit|NotebookRead)$/.test(tool)) {
        await markSeen($, path)
        if (isNew) await update($, guardAtom, g => ({ ...g, created: [...g.created, normPath(path)].slice(-500) }))
      }
      if (SHELL.test(tool) && typeof input.command === 'string') {
        if (!failed && /\bgit\s+diff\b/.test(input.command)) {
          const run = await read($, runAtom)
          const root = await git($, ['rev-parse', '--show-toplevel'], run.cwd)
          if (root) for (const rel of porcelainPaths(await git($, ['status', '--porcelain'], root))) await markSeen($, joinPath(root, rel))
        }
      }
    } catch {
      // Observation only.
    }
    return ran
  })

  // Failures in a row per command, counted only for commands that really ran
  // (tool.run fires after every permission check, so a refusal never counts).
  on('tool.run', async ($, e, next) => {
    // Reserve only after permission checks. Parallel tool checks can both see a free slot.
    const input = e as unknown as Record<string,unknown>
    if (e.tool === 'Agent' && reviewer(input.subagent_type)) {
      let reserved = false
      await update($, runAtom, r => {
        const pending = reserveReview(r, opt.maxReviewsPerTask, Date.now(), String(input.description ?? ''))
        reserved = pending !== null
        return pending ?? r
      })
      if (!reserved) return {deny:'Reviewer busy or unavailable. Hand off incomplete checks.'}
      let failed = true
      try {
        const result = await next(e)
        failed = result.deny !== undefined || result.isError === true
        return result
      } finally {
        if (failed) await update($, runAtom, r => finishReview(r,'failed',Date.now()))
      }
    }
    const ran = await next(e)
    try {
      const command = (e as unknown as Record<string, unknown>).command
      if (SHELL.test(String(e.tool)) && typeof command === 'string' && ran.deny === undefined) {
        const failed = ran.isError === true
        const key = normCommand(command)
        const prev = (await read($, guardAtom)).fails[key] ?? 0
        await update($, guardAtom, g => ({ ...g, fails: { ...g.fails, [key]: failed ? prev + 1 : 0 } }))
        if (failed && prev >= 1) await update($, runAtom, r => ({ ...r, repeatFailures: r.repeatFailures + 1 }))
      }
    } catch {
      // Observation only.
    }
    return ran
  })

  // Every model request: tokens by model, advisor calls, the 100k Haiku cliff.
  on('turn.step', async function* ($, e, next) {
    const result = yield* next(e)
    try {
      const usage = result.usage
      const advisor = (result.serverToolUses ?? []).filter(u => u.name === 'advisor').length
      const isMain = e.agentId === undefined
      const prompt = usage ? usage.input_tokens + usage.cache_read_input_tokens + usage.cache_creation_input_tokens : 0
      const key = usage ? bucketKey(usage.model || e.model, prompt) : ''
      await update($, runAtom, r => {
        const models = { ...r.models }
        const writes = splitWrites(usage?.cache_creation_input_tokens ?? 0, usage?.ephemeral_1h_input_tokens)
        if (usage) {
          const b = { ...(models[key] ?? emptyBucket()) }
          b.requests += 1
          b.input += usage.input_tokens
          b.output += usage.output_tokens
          b.cacheRead += usage.cache_read_input_tokens
          b.cacheWrite1h += writes.long
          b.cacheWrite5m += writes.short
          models[key] = b
        }
        return {
          ...r,
          models,
          observedAgents: isMain || !usage ? r.observedAgents : [...new Set([...(r.observedAgents ?? []), String(e.agentId)])],
          missingAgentUsage: r.missingAgentUsage || (!isMain && !usage),
          unknownWriteTokens: (r.unknownWriteTokens ?? 0) + writes.unknown,
          steps: r.steps + 1,
          mainSteps: r.mainSteps + (isMain ? 1 : 0),
          advisorCalls: r.advisorCalls + (isMain ? advisor : 0),
          agentAdvisorCalls: r.agentAdvisorCalls + (isMain ? 0 : advisor),
          peakContext: isMain ? Math.max(r.peakContext, prompt) : r.peakContext,
          haikuOver100k: r.haikuOver100k + (key.endsWith('>100k') ? 1 : 0),
        }
      })
      if (key.endsWith('>100k')) await alertOnce($, 'haiku100k', 'a Haiku request went over 100k tokens and was billed at 5x. Keep explorer questions narrower.')
      if (!isMain && advisor > 0) await alertOnce($, 'agentAdvisor', 'a subagent used the built-in Advisor. Check your Claude configuration for duplicate review costs.')
      if (isMain) {
        const lead = { model: usage?.model || e.model, effort: e.effort === undefined ? '' : String(e.effort) }
        const cur = (await read($, dashAtom)).lead
        if (cur.model !== lead.model || cur.effort !== lead.effort) await update($, dashAtom, d => ({ ...d, lead }))
      }
      if (isMain) await showStatus($, opt)
    } catch {
      // Observation only.
    }
    return result
  })

  // At a high context share, ask for a handoff before more work piles on.
  on('prompt.submit', async ($, e, next) => {
    const pct = await contextPercent($, opt)
    const run = await startRun($)
    if (pct < opt.warnPercent) {
      if (run.lastWarnPercent) await update($, runAtom, r => ({ ...r, lastWarnPercent: 0 }))
      return next(e)
    }
    if (run.lastWarnPercent && pct < run.lastWarnPercent + 10) return next(e)
    await update($, runAtom, r => ({ ...r, lastWarnPercent: pct }))
    const note = `${PLUGIN}: context is at ${pct}% of the ${Math.round(opt.contextBudgetTokens / 1000)}k budget. Before new work, run the ${PLUGIN}:handoff skill to write STATE.md, then ask the user to /clear and continue from STATE.md.`
    return next({ ...e, context: [...(e.context ?? []), note] })
  })

  // End of each main turn: save the record and refresh evidence.
  on('turn.complete', async ($, e, next) => {
    const result = await next(e)
    try {
      if (e.agentId !== undefined) return result
      const run = await flush($)
      // Read once per main turn, never during footer rendering.
      try {
        const home = (await $.env.get('USERPROFILE')) || (await $.env.get('HOME'))
        const raw = home ? await $.fs.read(`${home}/.claude/lean-planes/grades.jsonl`).catch(() => '') : ''
        await update($, dashAtom, d => ({ ...d, grade: gradeBadge(run, raw, d.lastEdit ?? 0, Date.now()) }))
      } catch {
        await update($, dashAtom, d => ({ ...d, grade: 'unknown' as const })).catch(() => undefined)
      }
    } catch {
      // Observation only.
    }
    return result
  })

  on('session.end', async ($, e, next) => {
    try {
      await flush($)
    } catch {
      // Observation only.
    }
    return next(e)
  })

  // Explorer findings must carry evidence.
  on('agent.report', async ($, e, next) => {
    const report = await next(e)
    try {
      const type = shortType(e.subagentType)
      const fin = finishSwarm((await read($, dashAtom)).swarm, type, e.status, Date.now())
      if (fin) await setAgent($, fin.id, fin.agent, `${type} ${fin.agent.status}`)
    } catch {
      // Observation only.
    }
    if (reviewer(e.subagentType)) {
      const verdict = reportVerdict(e.status,report)
      let outcome = 'INVALID'
      await update($, runAtom, r => {
        const done = finishReview(r,verdict,Date.now())
        outcome = done === r ? 'INVALID' : done.reviewLast ?? 'INVALID'
        return done
      })
      await logDash($, 'review', `Opus · ${outcome}`)
      if (report.consumed !== undefined) return report
      if (outcome === 'INVALID' || outcome === 'stale')
        return {...report,text:'BLOCK: missing, stale or invalid review evidence. Do not mark verified.'}
      return report
    }
    if (report.consumed !== undefined || !EXPLORER.test(e.subagentType) || e.status !== 'completed') return report
    const gated = gateFindings(report.text)
    if (gated.dropped === 0) return report
    await update($, runAtom, r => ({ ...r, rejectedFindings: r.rejectedFindings + gated.dropped }))
    return { ...report, text: gated.text }
  })

  // Offer each agent only in the phase that uses it.
  on('agent.offer', async ($, e, next) => {
    if (!e.agent.startsWith(`${PLUGIN}:`)) return next(e)
    const current = await read($, runAtom)
    const run = current.id ? current : {...current,phase:await storedPhase($)}
    const phase = phaseNo(run.phase)
    if (EXPLORER.test(e.agent) && phase < 3) return { isOffered: false }
    if (e.agent === `${PLUGIN}:opus-reviewer` && !offerReviewer(run,opt.maxReviewsPerTask)) return { isOffered: false }
    return next(e)
  })

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const { Box, Text, Progress } = $.ui.resolve(e)
    const run = await read($, runAtom)
    const dash: Dash = await read($, dashAtom)
    const pct = await contextPercent($, opt).catch(() => 0)
    const C = dash.colors ?? paneColors('')
    const wide = (e.viewport?.columns ?? 100) >= 90
    const logRows = Math.max(3, Math.min(8, (e.viewport?.rows ?? 40) - 30))
    const lanes: [string, Lane][] = [['which file', 'file'], ['which tool', 'tool'], ['retry or stop', 'retry']]
    const acted = dash.file.code + dash.tool.code + dash.retry.code
    const cards = Object.entries(dash.swarm).filter(([,a]) => !reviewer(a.type)).slice(-3)
    const running = Object.values(dash.swarm).filter(a => !reviewer(a.type) && a.status === 'running').length
    const laneColor = { rules: C.rules, advisor: C.opus, review: C.opus, swarm: C.haiku, guard: C.sonnet } as const
    const lead = dash.lead.model ? dash.lead.model.replace(/^claude-/, '').replace(/-(\d+)-(\d+)$/, ' $1.$2') : 'sonnet'
    return (
      <Box flexDirection="column" gap={1}>
        <Text bold>{`CLAUDE CODE · ${lead.toUpperCase()} BUILDS · HAIKU SWARMS`}</Text>
        <Box flexDirection="row" gap={2} flexWrap="wrap">
          <Text color={C.sonnet}>■ sonnet · lead</Text>
          <Text color={C.haiku}>■ haiku · swarm</Text>
          <Text color={C.rules}>■ rules · in code</Text>
          <Text color={C.opus}>■ opus · review</Text>
        </Box>
        <Text dimColor>{`${run.phase} · context ${pct}% of ${Math.round(opt.contextBudgetTokens / 1000)}k · est ${usd(measure(run).estimate)} (engine ${usd(measure(run).engine)})`}</Text>
        <Box flexDirection={wide ? 'row' : 'column'} gap={2}>
          <Box borderStyle="round" borderColor={C.opus} flexDirection="column" paddingX={1} width={wide ? '34%' : undefined}>
            <Text color={C.opus} bold>OPUS · review</Text>
            <Text color={C.opus}>{`${route(run,opt)} · ${run.reviewCalls ?? 0}/${opt.maxReviewsPerTask} used`}</Text>
            <Text color={run.reviewLast === 'APPROVE' ? C.rules : ['BLOCK','INVALID','REVISE','failed'].includes(run.reviewLast ?? '') ? C.error : C.opus} bold>{`Review · ${run.reviewReason ?? '—'} · ${run.reviewLast ?? 'none'}`}</Text>
            <Text>{`Approved ${run.reviewApproved ?? 0} · revise ${run.reviewRevised ?? 0}`}</Text>
            <Text>{`Blocked or invalid ${run.reviewBlocked ?? 0}`}</Text>
            <Text dimColor>{run.reviewMs == null ? 'Duration unavailable' : `Last report · ${(run.reviewMs/1000).toFixed(1)}s`}</Text>
            <Text dimColor>Read-only · high risk or repeated failure</Text>
          </Box>
          <Box flexDirection="column" gap={1} flexGrow={1}>
            <Box borderStyle="round" borderColor={C.sonnet} flexDirection="column" paddingX={1}>
              <Text color={C.sonnet} bold>{`${lead} · main session`}</Text>
              <Text>edits + runs tests</Text>
              <Text dimColor>{`effort ${dash.lead.effort || 'default'} · requests ${run.mainSteps} · peak ${kTokens(run.peakContext)}`}</Text>
            </Box>
            <Box borderStyle="round" borderColor={C.rules} flexDirection="column" paddingX={1}>
              <Text color={C.rules} bold>{`RULES · decision layer · ${acted} acted in code`}</Text>
              {lanes.map(([label, lane]) => (
                <Progress label={label} value={dash[lane].code} max={Math.max(1, dash[lane].code + dash[lane].model)} valueText={`${dash[lane].code}/${dash[lane].code + dash[lane].model}`} color={C.rules} />
              ))}
              <Text dimColor>acted → handled in code · passed → left to Sonnet</Text>
            </Box>
            <Text color={C.haiku}>{`delegate to subagents · haiku · ${running} running`}</Text>
            <Box flexDirection={wide ? 'row' : 'column'} gap={1}>
              {cards.length === 0 && <Text dimColor>no subagents yet</Text>}
              {cards.map(([id, a]) => (
                <Box key={id} borderStyle="round" borderColor={C.haiku} flexDirection="column" paddingX={1} flexGrow={1}>
                  <Text bold>{a.type}</Text>
                  <Text color={C.haiku}>{a.type.startsWith('haiku-') ? 'Haiku 5.5' : 'subagent'}</Text>
                  {a.status === 'running'
                    ? <Progress label="working" color={C.haiku} />
                    : <Progress label={a.status} value={1} color={a.status === 'done' ? C.haiku : C.sonnet} />}
                  <Text dimColor wrap="truncate">{a.description || ' '}</Text>
                  <Text>{a.status === 'running' ? '◐ running' : a.status === 'done' ? '✓ done' : '✗ failed'}</Text>
                </Box>
              ))}
            </Box>
            <Box borderStyle="round" borderColor={C.sonnet} flexDirection="column" paddingX={1}>
              <Text color={C.sonnet} bold>{`back to ${lead} · lead`}</Text>
              <Text>review + verify</Text>
            </Box>
          </Box>
        </Box>
        <Box borderStyle="round" flexDirection="column" paddingX={1}>
          <Text bold>session log</Text>
          {dash.log.length === 0 && <Text dimColor>nothing yet</Text>}
          {dash.log.slice(-logRows).map(entry => (
            <Text>
              <Text dimColor>{`${clock(entry.at)}  `}</Text>
              <Text color={laneColor[entry.lane]}>{entry.lane.padEnd(9)}</Text>
              {entry.text}
            </Text>
          ))}
        </Box>
      </Box>
    )
  })

  // The status row above the prompt, like the reference's bottom line.
  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    const run = await read($, runAtom)
    if (e.props.hasSurvey || run.mainSteps === 0) return next(e)
    const dash: Dash = await read($, dashAtom)
    const { Box, Text } = $.ui.resolve(e)
    const agents = Object.values(dash.swarm)
    const acted = dash.file.code + dash.tool.code + dash.retry.code
    const opus = run.reviewLast ?? route(run, opt)
    return (
      <Box gap="sm" flexWrap="wrap">
        <Text>{`agents [${agentBadge(agents, Date.now())}]`}</Text>
        <Text bold>{`grade [${dash.grade ?? 'unknown'}]`}</Text>
        <Text>{`opus [${opus}]`}</Text>
        <Text>{`rules [${acted} acted]`}</Text>
        <Text dimColor>/lean pane</Text>
      </Box>
    )
  })

  on('command.run', { command: 'lean' }, async ($, e) => {
    await startRun($)
    const [verb = 'status', arg = ''] = e.args.trim().split(/\s+/)
    if (verb === 'grader') {
      const run = await read($, runAtom)
      return { text: graderText(phaseNo(run.phase), `${$.plugin.root}/scripts/grade.ps1`, run.attemptId ?? '') }
    }
    if (verb === 'phase') {
      const n = phaseNo(arg.toUpperCase())
      if (!arg || !/^P?[1-4]$/i.test(arg)) return { text: `Phases: ${PHASES.join(', ')}. Usage: /lean phase P2` }
      await $.store.set('phase', PHASES[n - 1])
      return { text: `Phase set to ${PHASES[n - 1]}. It applies from the next session, so this one's prompt cache stays intact.` }
    }
    if (verb === 'pane') {
      const { isPlaced } = await $.ui.open({ id: PANE, title: 'lean-planes' })
      return { text: isPlaced ? 'Dashboard opened.' : 'This surface has no room for a pane right now: try a wider window.' }
    }
    if (verb === 'reset') {
      const keys = (await $.store.keys()).filter(key => key.startsWith('run:'))
      for (const key of keys) await $.store.delete(key)
      const cwd = (await read($, runAtom)).cwd
      await update($, runAtom, () => emptyRun())
      await startRun($, cwd)
      return { text: `Deleted ${keys.length} recorded runs. Grades in ~/.claude/lean-planes/grades.jsonl are kept.` }
    }
    if (verb === 'report' || verb === 'export') {
      await flush($)
      const keys = (await $.store.keys()).filter(key => key.startsWith('run:'))
      const runs = (await Promise.all(keys.map(key => $.store.get(key)))).filter(Boolean) as RunRecord[]
      const home = (await $.env.get('USERPROFILE')) || (await $.env.get('HOME')) || ''
      const gradesPath = `${home}/.claude/lean-planes/grades.jsonl`
      const grades: Grade[] = []
      const raw = await $.fs.read(gradesPath).catch(() => '')
      for (const line of (typeof raw === 'string' ? raw : '').split('\n')) {
        try {
          const clean = line.replace(/^\uFEFF/, '').trim()
          if (clean) grades.push(JSON.parse(clean) as Grade)
        } catch {
          // skip a bad line
        }
      }
      const run = await read($, runAtom)
      const branches = await git($, ['branch', '--merged', opt.mergeBase, '--format=%(refname:short)'], run.cwd).catch(() => '')
      const data = reportData(runs, grades, new Set(branches.split(/\r?\n/).filter(Boolean)), run.repoId)
      if (verb === 'export') {
        const path = `${home}/.claude/lean-planes/runs.json`
        await $.fs.write(path, JSON.stringify(data, null, 2))
        return { text: `Wrote ${runs.length} runs and ${grades.length} grades to ${path}.` }
      }
      return { text: renderReport(data), isTextDisplayOnly: true }
    }
    const run = await flush($)
    const pct = await contextPercent($, opt).catch(() => 0)
    const lines = [
      `${PLUGIN} · ${run.phase} · branch ${run.branch || '(none)'} · review ${route(run,opt)} · ${run.reviewLast ?? 'none'}`,
      `task ${run.taskId || run.branch} · grader -ExperimentId ${run.experimentId} -AttemptId ${run.attemptId}`,
      `context ${pct}% of ${Math.round(opt.contextBudgetTokens / 1000)}k · peak ${Math.round(run.peakContext / 1000)}k`,
      `requests ${run.steps} (main ${run.mainSteps}) · reviews ${run.reviewCalls ?? 0}/${opt.maxReviewsPerTask} · legacy calls ${run.advisorCalls + run.agentAdvisorCalls}`,
      `repeat failures ${run.repeatFailures} · loops blocked ${run.loopsBlocked} · read-before-act denials ${run.readDenials} · guard asks ${run.guardAsks}`,
      `explorer findings dropped ${run.rejectedFindings} · Haiku >100k requests ${run.haikuOver100k}`,
      `engine cost estimate ${usd(measure(run).engine)}`,
      ...Object.entries(run.models).map(([m, b]) => `  ${m}: ${b.requests} req · in ${b.input} · out ${b.output} · cache read ${b.cacheRead} · write 5m ${b.cacheWrite5m} · write 1h ${b.cacheWrite1h}`),
    ]
    return { text: lines.join('\n'), isTextDisplayOnly: true }
  })
}
