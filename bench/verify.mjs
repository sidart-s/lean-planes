import { execFileSync, spawnSync } from 'node:child_process'
import { stripTypeScriptTypes } from 'node:module'
import { runInNewContext } from 'node:vm'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { cases } from './cases.mjs'
import { holdouts } from './holdouts.mjs'
import { feature } from './prompts.mjs'

export const root = fileURLToPath(new URL('../', import.meta.url))
export const git = (...args) => execFileSync('git', args, {cwd:root, encoding:'utf8'})
export function source(c, ref = c.parent) {
  const text = git('show', ref + ':hooks/lib.ts').replace(/^import type .*$/m,'')
  if (ref !== c.parent || !c.seed) return text
  const [from, to] = c.seed
  if (text.split(from).length !== 2) throw Error('Seed drift: ' + c.id)
  return text.replace(from, to)
}

const helpers = `
function run(id, phase = 'P1-baseline', repo = '/one') {
  return {...emptyRun(), id, phase, cwd:repo, steps:1, branch:'fix-login',
    repoId:repo, taskId:'login', experimentId:phase, attemptId:id}
}
function grade({branch,repoId,taskId,experimentId,attemptId},pass) {
  return {branch,repoId,taskId,experimentId,attemptId,pass}
}
function row(rs,gs,phase='P1-baseline',merged=new Set(),repo='/one') {
  return reportText(rs,gs,merged,repo).split('\\n').find(x=>x.startsWith('| '+phase+' |'))
    .split('|').slice(1,-1).map(x=>x.trim())
}
function legacy() {
  const r = {...emptyRun(),steps:1,branch:'legacy'}
  return row([r],[{branch:'legacy',pass:true}])[3]==='1'
}
`

// No model-provided filenames or commands. Isolate evaluation in a permission-limited process.
export function verify(c, text) {
  const p = spawnSync(process.execPath, ['--permission','--allow-fs-read='+fileURLToPath(new URL('.',import.meta.url)),
    '--max-old-space-size=96','--disable-proto=throw',fileURLToPath(import.meta.url),'check',c.id],
    {input:text,encoding:'utf8',timeout:5000,env:{},windowsHide:true})
  return p.status === 0 ? 'pass' : p.status === 1 ? 'fail' : 'error'
}

if (process.argv[2] === 'check') {
  const id = process.argv[3]
  // Offline M8 trial only. Keep the primary cases and existing holdouts unchanged.
  const c = id==='m8-isolation' ? {check:`
    const left=run('shared'), right=run('shared',left.phase,'/other')
    const grades=[grade(right,false),grade(left,true)]
    return outcomes([left,right],grades).join()==='passed,failed' &&
      outcomes([right,left],grades.reverse()).join()==='failed,passed'
  `} : id.startsWith('holdout-') ? {check:holdouts[id.slice(8)]} : [...cases,feature].find(x=>x.id===id)
  try {
    const raw = readFileSync(0,'utf8')
    const js = stripTypeScriptTypes(raw).replace(/^export /gm,'')
    if (c === feature && !/^export\s+function\s+remainingBudget\b/m.test(raw)) process.exit(1)
    const ok = runInNewContext(js + '\n;(()=>{' + helpers + c.check + '})()', Object.create(null),
      {timeout:1000,contextCodeGeneration:{strings:false,wasm:false},microtaskMode:'afterEvaluate'})
    process.exitCode = ok === true ? 0 : 1
  } catch { process.exitCode = 2 }
} else if (process.argv[2] === 'selftest') {
  if (process.argv[3] && !cases.some(c=>c.id===process.argv[3])) throw Error('Unknown case')
  for (const c of cases) {
    if (process.argv[3] && c.id !== process.argv[3]) continue
    if (!c.seed && git('rev-parse',c.reference+'^').trim() !== git('rev-parse',c.parent).trim())
      throw Error('Expected the direct parent for '+c.id)
    const red = verify(c,source(c)), green = verify(c,source(c,c.reference))
    console.log(c.id,red,green)
    if (red !== 'fail' || green !== 'pass') process.exitCode = 1
  }
}
