import { expect, test, mock } from 'claude-code/testing'

import {
  gradeBadge, agentBadge,
  ACTS, DISCARD, FORCE_PUSH, bigRead, bucketCost, bucketKey, meter, measure, splitWrites, outcomes, deleteTargets, emptyBucket, emptyRun, gateFindings,
  emptyDash, finishSwarm, namesSecret, phaseNo, porcelainPaths, reportData, reportText, rulesText,
} from '../hooks/lib'

test('footer scopes grades to the current attempt and invalidates edits', async () => {
  const run = { ...emptyRun(), startedAt: 100, repoId: '/r', taskId: 'T', attemptId: 'A', experimentId: 'P1', branch: 'fix' }
  const row = (extra = {}) => JSON.stringify({ ...run, ts: new Date(200).toISOString(), pass: true, ...extra })
  const grade = (raw: string, edit = 0) => gradeBadge(run, raw, edit, 300)
  expect(grade(row())).toBe('passed')
  expect(grade(row({pass:false}))).toBe('failed')
  expect(grade(row(), 250)).toBe('stale')
  expect(grade(row({attemptId:'B'}))).toBe('unknown')
  expect(grade(row({level:'partial'}))).toBe('unknown')
  expect(grade(row({ts:'bad'}))).toBe('unknown')
  expect(grade(row() + '\n' + row({pass:false}))).toBe('unknown')
  expect(grade('{')).toBe('unknown')
})

test('agent counts distinguish old starts from failures', async () => {
  const agent = { type:'explorer', description:'', status:'running' as const, at:1 }
  expect(agentBadge([agent], 2)).toBe('1 running')
  expect(agentBadge([agent, {...agent,status:'failed'}], 999999)).toBe('0 running · 1 stale · 1 failed')
})

test('secrets are recognized, examples are not', async () => {
  expect(namesSecret('cat .env')).toBe(true)
  expect(namesSecret('C:\\repo\\.env.local')).toBe(true)
  expect(namesSecret('/home/me/.ssh/id_ed25519')).toBe(true)
  expect(namesSecret('config/secrets.yaml')).toBe(true)
  expect(namesSecret('cp .env.example .env.sample')).toBe(false)
  expect(namesSecret('src/environment.ts')).toBe(false)
})

test('destructive git and deletes are spotted', async () => {
  expect(FORCE_PUSH.test('git push --force origin main')).toBe(true)
  expect(FORCE_PUSH.test('git push -f')).toBe(true)
  expect(FORCE_PUSH.test('git push origin main')).toBe(false)
  expect(DISCARD.test('git reset --hard HEAD~1')).toBe(true)
  expect(DISCARD.test('git clean -fd')).toBe(true)
  expect(DISCARD.test('git reset HEAD file.ts')).toBe(false)
  expect(deleteTargets('rm -rf build notes.txt')).toEqual(['build', 'notes.txt'])
  expect(deleteTargets('Remove-Item -Recurse -Force dist')).toEqual(['dist'])
  expect(deleteTargets('ls -la')).toBe(undefined)
})

test('test, build and push commands need fresh reads', async () => {
  expect(ACTS.test('npm test')).toBe(true)
  expect(ACTS.test('pnpm run build')).toBe(true)
  expect(ACTS.test('pytest -q tests/x.py')).toBe(true)
  expect(ACTS.test('go test ./...')).toBe(true)
  expect(ACTS.test('git push origin t-003')).toBe(true)
  expect(ACTS.test('git status')).toBe(false)
  expect(ACTS.test('cat test_utils.py')).toBe(false)
})

test('git status paths: renames give the new path, deletions are skipped', async () => {
  expect(porcelainPaths(' M src/a.ts\n D gone.ts\nR  old.ts -> new.ts\n?? notes.md\n')).toEqual(['src/a.ts', 'new.ts', 'notes.md'])
})

test('explorer findings without evidence are dropped or rejected', async () => {
  const mixed = '- src/a.ts:12 - parse() - `function parse()`\n- it is probably in utils somewhere'
  const g = gateFindings(mixed)
  expect(g.dropped).toBe(1)
  expect(g.text.includes('src/a.ts:12')).toBe(true)
  expect(g.text.includes('probably')).toBe(false)
  expect(gateFindings('- maybe here\n- or there').text.startsWith('[lean-planes] Report rejected')).toBe(true)
  expect(gateFindings('NOT FOUND. Searched parse(, Parser.').dropped).toBe(0)
})

test('Haiku 5.5 over 100k is priced at 5x', async () => {
  expect(bucketKey('claude-haiku-5-5', 120_000)).toBe('claude-haiku-5-5>100k')
  expect(bucketKey('claude-haiku-5-5', 90_000)).toBe('claude-haiku-5-5')
  expect(bucketKey('claude-sonnet-5-5', 300_000)).toBe('claude-sonnet-5-5')
  const b = { ...emptyBucket(), input: 1_000_000 }
  expect(bucketCost('claude-haiku-5-5>100k', b)).toBe(5 * bucketCost('claude-haiku-5-5', b)!)
  expect(bucketCost('claude-opus-5-5', b)).toBe(2 * bucketCost('claude-sonnet-5-5', b)!)
})

test('the rules grow with the phase', async () => {
  expect(phaseNo('P3')).toBe(3)
  expect(phaseNo('P2-advisor')).toBe(2)
  expect(phaseNo('nonsense')).toBe(1)
  expect(rulesText(1, true).includes('Advisor')).toBe(false)
  expect(rulesText(2, true).includes('opus-reviewer')).toBe(true)
  for (const compact of [false, true]) {
    expect(rulesText(1, false, '', '', compact).includes('opus-reviewer')).toBe(false)
    for (const phase of [2, 3, 4]) {
      const rules = rulesText(phase, false, '', '', compact)
      for (const cue of ['opus-reviewer', 'before locking the plan', 'same error has appeared twice', 'before declaring done', 'acceptance criteria']) {
        expect(rules.includes(cue)).toBe(true)
      }
    }
  }
  expect(rulesText(3, true).includes('haiku-search')).toBe(true)
})

test('the report prices a phase per passed task', async () => {
  const run = { ...emptyRun(), id: 'a', phase: 'P1-baseline', branch: 't-001', steps: 1, models: { 'claude-sonnet-5-5': { ...emptyBucket(), requests: 1, input: 1_000_000 } } }
  const text = reportText([run], [{ branch: 't-001', pass: true }], new Set(['t-001']))
  expect(text.includes('| P1-baseline | 1 | 1 | 1 | 1 | $2.00 |')).toBe(true)
})

const login = {
  ...emptyRun(), id: 'a', attemptId: 'a', taskId: 'login', branch: 'fix-login',
  repoId: '/project', cwd: '/project', experimentId: 'P1-baseline', steps: 1,
}
const verdict = (r: typeof login, pass: boolean) => ({
  repoId: r.repoId, taskId: r.taskId, experimentId: r.experimentId, attemptId: r.attemptId,
  branch: r.branch, pass,
})

test('fix-login grades stay in their experiment in either order', async () => {
  const second = { ...login, id: 'b', attemptId: 'b', phase: 'P2-advisor', experimentId: 'P2-advisor' }
  const grades = [verdict(login, false), verdict(second, true)]
  for (const order of [grades, [...grades].reverse()]) {
    const report = reportText([login, second], order, new Set())
    expect(report.includes('| P1-baseline | 1 | 1 | 0 |')).toBe(true)
    expect(report.includes('| P2-advisor | 1 | 1 | 1 |')).toBe(true)
  }
})

test('fix-login grades stay in their repository in either order', async () => {
  const other = { ...login, id: 'b', attemptId: 'b', cwd: '/other', repoId: '/other' }
  const grades = [verdict(login, false), verdict(other, true)]
  for (const order of [grades, [...grades].reverse()]) {
    const report = reportText([login, other], order, new Set())
    expect(report.includes('| P1-baseline | 2 | 2 | 1 |')).toBe(true)
  }
})

test('retries retain previous results and conflicting grades are unknown', async () => {
  const retry = { ...login, id: 'b', attemptId: 'b' }
  const grades = [verdict(login, false), verdict(retry, true)]
  expect(outcomes([login, retry], grades).join()).toBe('failed,passed')
  expect(outcomes([login], [...grades, verdict(login, true)])[0]).toBe('unknown')
  expect(outcomes([login], [{ ...verdict(login, true), taskId: 'different' }])[0]).toBe('ungraded')
  expect(reportText([login, retry], grades, new Set()).includes('| P1-baseline | 2 | 1 | 1 |')).toBe(true)
})

test('legacy grades must identify a single historical run', async () => {
  const a = { ...emptyRun(), id: 'old', cwd: '/a', branch: 'fix-login', steps: 1 }
  const b = { ...a, cwd: '/b', id: 'other' }
  const grade = { branch: a.branch, pass: true }
  expect(outcomes([a, b], [grade]).join()).toBe('unknown,unknown')
  expect(outcomes([a, b], [{ ...grade, repo: '/a' }]).join()).toBe('passed,ungraded')
  expect(outcomes([a, { ...a, phase: 'P2-advisor' }], [grade]).join()).toBe('unknown,unknown')
  expect(outcomes([login], [grade])[0]).toBe('ungraded')
})

const priced = { ...login, mainSteps: 1, engineCostUsd: 19,
  models: { 'claude-sonnet-5-5': { requests: 1, input: 1e6, output: 1e6,
    cacheWrite5m: 1e6, cacheWrite1h: 1e6, cacheRead: 1e6 } } }

test('five token categories reconcile independently with engine cost', async () => {
  const writes = splitWrites(500, 125)
  expect(writes.short).toBe(375)
  expect(writes.long).toBe(125)
  expect(splitWrites(500).unknown).toBe(500)
  expect(measure({ ...priced, unknownWriteTokens: 500 }).estimate).toBe(null)
  expect(measure({ ...priced, agentCalls: 1, observedAgents: ['worker'], mainSteps: 0 }).estimate).toBe(18.6)
  const m = measure(priced)
  expect(m.estimate).toBe(18.6)
  expect(m.engine).toBe(19)
  expect(m.delta?.toFixed(2)).toBe('0.40')
  expect(bucketCost('claude-opus-5-5', { ...emptyBucket(), cacheRead: 1e6 })).toBe(0.2)
  expect(bucketCost('claude-sonnet-unknown', emptyBucket())).toBe(null)
  expect(bucketKey('claude-haiku-5-5', 100000)).toBe('claude-haiku-5-5')
})

test('missing usage is distinct from observed zero and never supplemented by engine totals', async () => {
  expect(measure(login).estimate).toBe(null)
  expect(measure(login).engine).toBe(null)
  const zero = { ...priced, engineCostUsd: 0, models: { 'claude-sonnet-5-5': { ...emptyBucket(), requests: 1 } } }
  expect(measure(zero).estimate).toBe(0)
  expect(measure(zero).engine).toBe(0)
  expect(measure({ ...priced, advisorCalls: 1 }).estimate).toBe(null)
  expect(measure({ ...priced, agentAdvisorCalls: 1 }).gaps.includes('advisor')).toBe(true)
  expect(measure({ ...priced, agentCalls: 1 }).gaps.includes('subagent')).toBe(true)
  expect(measure({ ...priced, steps: 2 }).estimate).toBe(null)
  expect(measure({ ...priced, models: { other: emptyBucket() } }).estimate).toBe(null)
})

test('export and report include failed retries, ungraded work and only local merges', async () => {
  const retry = { ...priced, id: 'b', attemptId: 'b' }
  const other = { ...priced, id: 'c', attemptId: 'c', repoId: '/other', cwd: '/other' }
  const runs = [priced, retry, other]
  const grades = [verdict(priced, false), verdict(retry, true)]
  const merged = new Set(['fix-login'])
  const data = reportData(runs, grades, merged, '/project')
  const row = JSON.parse(JSON.stringify(data)).summary[0]
  expect(row.tasks).toBe(2)
  expect(row.passed).toBe(1)
  expect(row.merged).toBe(1)
  expect(row.costPerPassed.toFixed(2)).toBe('55.80')
  expect(row.engine).toBe(57)
  expect(row.tokens.cacheRead).toBe(3e6)
  expect(data.attempts.map(a => a.outcome).join()).toBe('failed,passed,ungraded')
  const report = reportText(runs, grades, merged, '/project')
  expect(report.includes('| P1-baseline | 3 | 2 | 1 | 1 | $55.80 | $57.00 | $55.80 |')).toBe(true)
  expect(report.includes('ungraded')).toBe(true)
})

test('zero passes and incomplete coverage have separate displays and null export costs', async () => {
  const failed = [verdict(priced, false)]
  const zero = reportData([priced], failed, new Set()).summary[0]!
  expect(zero.costPerPassed).toBe(null)
  expect(reportText([priced], failed, new Set()).includes('$19.00 | n/a |')).toBe(true)
  const passed = [verdict(login, true)]
  const missing = reportData([login], passed, new Set()).summary[0]!
  expect(missing.estimate).toBe(null)
  expect(missing.costPerPassed).toBe(null)
  expect(reportText([login], passed, new Set()).includes('| unknown | unknown | unknown |')).toBe(true)
  expect(reportData([emptyRun()], [], new Set()).summary.length).toBe(0)
})

test('a force-push is put to the person even when the engine allows it', async ($, on) => {
  on('tool.check', () => ({ decision: 'allow' as const }))
  const verdict = await $.tool.check({ tool: 'Bash', input: { command: 'git push --force origin main' } })
  expect(verdict.decision).toBe('ask')
})

test('an ordinary command keeps the engine verdict', async ($, on) => {
  on('tool.check', () => ({ decision: 'allow' as const }))
  const verdict = await $.tool.check({ tool: 'Bash', input: { command: 'git status' } })
  expect(verdict.decision).toBe('allow')
})

test('decision layer helpers', async () => {
  expect(bigRead(200_000, 120_000)).toBe(true)
  expect(bigRead(50_000, 120_000)).toBe(false)
  expect(meter(3, 4, 8)).toBe('██████░░')
  expect(meter(0, 0, 4)).toBe('░░░░')
})

const PANE = { plugin: 'lean-planes', component: 'Pane', requestId: 'lean-dashboard', props: { title: 'lean-planes', isFocused: false, bodyColumns: 80, placement: 'dock', scroll: { offset: 0, bodyRows: 30 }, view: {} } } as const

test('the dashboard draws its four planes on every surface', async $ => {
  for (const surface of ['terminal', 'desktop', 'vscode', 'mobile'] as const) {
    const ui = await $.ui.mount({ ...PANE, surface })
    expect(await ui.find({ type: 'Text', text: /OPUS · review/ })).toBeDefined()
    expect(await ui.find({ type: 'Text', text: /RULES · decision layer/ })).toBeDefined()
    expect(await ui.find({ type: 'Text', text: /delegate to subagents/ })).toBeDefined()
    await ui.unmount()
  }
})

test('a subagent is done when its report arrives, oldest first', async () => {
  const swarm = {
    a: { type: 'Explore', description: 'one', status: 'running' as const, at: 2 },
    b: { type: 'Explore', description: 'two', status: 'running' as const, at: 1 },
    c: { type: 'haiku-grep', description: 'three', status: 'done' as const, at: 0 },
  }
  const fin = finishSwarm(swarm, 'Explore', 'completed', 9)
  expect(fin?.id).toBe('b')
  expect(fin?.agent.status).toBe('done')
  expect(finishSwarm(swarm, 'Explore', 'stopped', 9)?.agent.status).toBe('failed')
  expect(finishSwarm(swarm, 'haiku-grep', 'completed', 9)).toBe(undefined)
})
test('linked worktrees and renamed branches keep an explicit task identity', async () => {
  const a = { ...priced, repoId: 'C:/Repo/.git', cwd: 'C:/Repo' }
  const b = { ...a, id: 'b', attemptId: 'b', cwd: 'C:/work', branch: 'new-name' }
  const pass = { ...verdict(b, true), repoId: 'c:\\repo\\.git', branch: 'renamed' }
  const data = reportData([a, b], [verdict(a, false), pass], new Set())
  expect(data.attempts.map(r => r.outcome).join()).toBe('failed,passed')
  expect(data.summary[0]!.tasks).toBe(1)
  expect(data.summary[0]!.costPerPassed).toBe(37.2)
  expect(rulesText(2, true, 'grade.ps1', 'b').includes('-ExperimentId P2-review -AttemptId b')).toBe(true)
})

test('a new run leaves a unique historical outcome intact', async () => {
  const old = { ...emptyRun(), id: 'old', cwd: login.cwd, branch: login.branch, steps: 1 }
  const grades = [{ branch: old.branch, repo: old.cwd, pass: true }, verdict(login, false)]
  expect(outcomes([old, login], grades).join()).toBe('passed,failed')
  expect(measure({ ...old, engineCostUsd: 0 }).engine).toBe(null)
})

test('compact policy is stable and retains safety, acceptance and phase rules', async () => {
  const compact = rulesText(1, false, '/a', 'id-a', true)
  expect(compact).toBe(rulesText(1, false, '/b', 'id-b', true))
  expect(compact.length < rulesText(1, false, '/a', 'id-a').length).toBe(true)
  for (const term of ['only writer','one task','switch models','secret','twice','Re-read','handoff','/clear',
    'commands','results','acceptance','unverified','/lean grader']) expect(compact.includes(term)).toBe(true)
  expect(rulesText(3,true,'','',true).includes('NOT FOUND')).toBe(true)
  expect(rulesText(4,false,'','',true).includes('Do not start')).toBe(true)
})

test('baseline cannot invoke a reviewer directly', async ($, on) => {
  on('tool.check', () => ({ decision: 'allow' as const }))
  const v = await $.tool.check({tool:'Agent',input:{subagent_type:'lean-planes:opus-reviewer',prompt:'check',description:'review'}})
  expect(v.decision).toBe('deny')
})

test('review export distinguishes current reviews from historical advisor usage',async()=>{
  const r={...emptyRun(),id:'r',steps:1,phase:'P2-review',reviewCalls:2,reviewRevised:1,reviewApproved:1,reviewLast:'APPROVE',reviewMs:402}
  const data=reportData([r],[],new Set())
  expect(data.summary[0]!.reviewsPerTask).toBe(2)
  expect(data.summary[0]!.advisorPerTask).toBe(0)
  expect(data.attempts[0]!.review.approved).toBe(1)
  expect(data.attempts[0]!.review.lastMs).toBe(402)
})

import {offerReviewer,reserveReview} from '../hooks/lib'
const offer = {agent:'lean-planes:opus-reviewer',description:'review',source:'plugin',provider:{plugin:'lean-planes',tier:'user' as const}}
test('the final reserved slot still resolves at dispatch while a second check is denied',async($,on)=>{
  const active=reserveReview({...emptyRun(),phase:'P2-review',reviewCalls:2},3,42)!
  expect(offerReviewer(active,3)).toBe(true)
  expect(reserveReview(active,3,43)).toBe(null)
  expect(offerReviewer({...active,reviewStarted:undefined},3)).toBe(false)
})
test('fresh session atoms after clear recover the stored phase',async($,on)=>{
  on('agent.offer',()=>({isOffered:true}))
  mock.store(on,{phase:'P2-review'})
  expect((await $.agent.offer(offer)).isOffered).toBe(true)
})
