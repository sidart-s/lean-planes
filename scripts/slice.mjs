// Trusted boundary for a single detached worktree. Tickets contain data, never commands.
import { execFileSync, spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, lstatSync, mkdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { loadTickets, validateTickets, readyTickets } from './tickets.mjs'
import { loadRunnerConfig, outside } from './runner.mjs'
import { route, safePath } from './routing.ts'
import { namesSecret } from '../hooks/lib.ts'

export const hash = x => createHash('sha256').update(x).digest('hex')
export const git = (cwd,...args) => execFileSync('git',['-c','core.longpaths=true','-c','core.hooksPath=/dev/null',...args],
  {cwd,stdio:'pipe',encoding:'utf8',maxBuffer:8<<20,timeout:30000})
const head = dir => git(dir,'rev-parse','HEAD').trim()
const clean = dir => !git(dir,'status','--porcelain','--untracked-files=all','--ignore-submodules=none')
const digest = p => hash(readFileSync(p))
export const binding = (o,root) => {
  const config = loadRunnerConfig(o.runner,{worktree:root})
  if (!outside(o.writer,root)) throw Error('external writer required')
  return hash(JSON.stringify([digest(o.writer),digest(o.runner),...[...config.checks.values()].flatMap(c=>
    c.heldout ? Object.keys(c.files).map(f=>digest(join(config.heldoutDir,f))) : [])]))
}
const pathOK = f => safePath(f) && !namesSecret(f) &&
  !/(^|\/)(?:\.git[^/]*|\.claude|\.codex|tickets|node_modules|\.env[^/]*|\.ssh|\.aws|secrets?|credentials?|con|aux|nul|prn|com\d|lpt\d)(?:[./]|$)/i.test(f)
const ancestry = (root,commit) => {
  try { git(root,'merge-base','--is-ancestor',commit,'HEAD'); return true } catch {return false}
}
export function select(root,options,history) {
  if (git(root,'rev-parse','--show-prefix').trim() || !clean(root)) throw Error('clean repository root required')
  const {limits,protect} = options
  if (!['attempts','ms','input','output','usd'].every(k=>Number.isFinite(limits?.[k]) && limits[k]>0 &&
    (k==='usd'||Number.isSafeInteger(limits[k]))) || limits.ms>3600000 || limits.attempts>10) throw Error('invalid budget')
  if (!Array.isArray(protect) || !protect.length || !protect.every(p=>typeof p==='string' && pathOK(p.replace(/\/$/,''))))
    throw Error('invalid protected paths')
  const o = {writer:realpathSync(options.writer),runner:realpathSync(options.runner),
    protect:protect.map(p=>p.replace(/\/$/,'')),limits}
  const trackedPaths=git(root,'ls-files','-z').split('\0')
  if (!o.protect.every(p=>trackedPaths.some(f=>f===p||f.startsWith(p+'/'))))
    throw Error('protected paths must contain tracked fixtures')
  const cfg = loadRunnerConfig(o.runner,{worktree:root})
  const ticketDir = join(root,'tickets')
  if (lstatSync(ticketDir).isSymbolicLink()) throw Error('unsafe ticket directory')
  const tracked = git(root,'ls-files','-z','--','tickets').split('\0')
  const tickets = loadTickets(ticketDir)
  const graph = validateTickets(tickets,{checks:cfg.checks})
  if (!graph.ok) throw Error('invalid ticket graph')
  const done = []
  const specs = new Map()
  for (const id of graph.order) {
    const t = tickets.find(x=>x.id===id)
    specs.set(id,hash(JSON.stringify([t,t.dependsOn.map(dep=>specs.get(dep))])))
  }
  for (const t of tickets) {
    const path = 'tickets/'+t.id+'.md'
    if (!tracked.includes(path) || !lstatSync(join(root,path)).isFile()) throw Error('canonical tracked tickets required')
    const approved = history.findLast(r=>r.status==='accepted' && r.ticket.id===t.id && r.spec===specs.get(t.id))
    if (approved) {
      if (!ancestry(root,approved.head)) throw Error('approved work awaits human integration')
      done.push(t.id)
    }
  }
  const ready = readyTickets(tickets,done)
  const ticket = tickets.find(t=>t.id===(options.ticket ?? ready[0]))
  if (!ticket || !ready.includes(ticket.id)) throw Error('ticket not ready')
  const plan = route(ticket,'adaptive',o.protect)
  if (plan.steps.length!==1 || plan.steps[0]!=='writer' || !ticket.files.every(pathOK))
    throw Error('human handoff required for risk, scope or path')
  const [reproducer,suite,...heldout] = ticket.verify
  const expected = options.checks?.[ticket.id] ?? ['reproducer-'+ticket.id,'suite','heldout-'+ticket.id,
    ...(cfg.checks.has('property-'+ticket.id)?['property-'+ticket.id]:[])]
  if (JSON.stringify(expected)!==JSON.stringify(ticket.verify) || !heldout.length || new Set(ticket.verify).size!==ticket.verify.length ||
    cfg.checks.get(reproducer).heldout || cfg.checks.get(suite).heldout ||
    !heldout.every(id=>cfg.checks.get(id).heldout) ||
    JSON.stringify(cfg.checks.get(reproducer).argv)===JSON.stringify(cfg.checks.get(suite).argv))
    throw Error('insufficient verification coverage')
  const base = head(root)
  const spec = specs.get(ticket.id)
  const prior = history.filter(r=>r.ticket.id===ticket.id && r.base===base)
  const total = prior.at(-1)?.total ?? {input:0,output:0,usd:0,ms:0,attempts:0}
  if (Object.keys(total).some(k=>total[k]===null || total[k]>=limits[k])) throw Error('budget exhausted or unknown')
  return {root,ticket,spec,base,branch:git(root,'branch','--show-current').trim(),plan,options:o,pins:binding(o,root),total}
}

export function checkTree(s) {
  if (head(s.root)!==s.base || git(s.root,'branch','--show-current').trim()!==s.branch ||
    !clean(s.root) || head(s.tree)!==s.head || !clean(s.tree) ||
    git(s.tree,'branch','--show-current').trim() || binding(s.options,s.root)!==s.pins)
    throw Error('stale inputs')
}

function checkedPath(tree,file) {
  let current = tree
  for (const component of file.split('/')) {
    current = join(current,component)
    try {
      if (lstatSync(current).isSymbolicLink()) throw Error('link in scope')
    } catch (err) { if (err.code!=='ENOENT') throw err }
  }
  return current
}

export function askWriter(s,remaining) {
  const files = Object.fromEntries(s.ticket.files.map(f=>{
    const path = checkedPath(s.tree,f)
    if (!existsSync(path)) return [f,null]
    if (!lstatSync(path).isFile() || lstatSync(path).size>256*1024) throw Error('unsupported source')
    const text = readFileSync(path,'utf8')
    if (/[\0\ufffd]/.test(text)) throw Error('binary source')
    return [f,text]
  }))
  const env = Object.fromEntries(['PATH','Path','SystemRoot','TEMP','TMP','HOME','USERPROFILE'].filter(k=>process.env[k]).map(k=>[k,process.env[k]]))
  const r = spawnSync(process.execPath,[s.options.writer],{cwd:dirname(s.options.writer),
    input:JSON.stringify({ticket:s.ticket,files,remaining}),env,encoding:'utf8',timeout:remaining.ms,
    killSignal:'SIGKILL',maxBuffer:1<<20,shell:false,windowsHide:true})
  if (r.error || r.status!==0) throw Error('adapter did not complete')
  return JSON.parse(r.stdout)
}

export function applyProposal(s,proposal) {
  const used = new Set()
  const testPath = /(^|\/)(tests?|spec|__tests__)\/|[._-](test|spec)s?\.[a-z]+$/i
  const changes = ['red','green'].map(phase=>{
    const map = proposal[phase]
    if (!map || typeof map!=='object' || Array.isArray(map) || !Object.keys(map).length) throw Error('missing changes')
    for (const [file,text] of Object.entries(map)) {
      if (!s.ticket.files.includes(file) || used.has(file) || testPath.test(file)!==(phase==='red') ||
        typeof text!=='string' || /[\0\ufffd]/.test(text) || Buffer.byteLength(text)>256*1024)
        throw Error('invalid scope')
      used.add(file)
    }
    return map
  })
  for (const [i,map] of changes.entries()) {
    for (const [file,text] of Object.entries(map)) {
      const path = checkedPath(s.tree,file)
      mkdirSync(dirname(path),{recursive:true})
      writeFileSync(path,text)
    }
    git(s.tree,'--literal-pathspecs','add','--',...Object.keys(map))
    git(s.tree,'-c','user.name=Local factory','-c','user.email=factory@localhost','commit','--no-gpg-sign','-qm',
      s.ticket.id+(i===0?' failing test':' candidate'))
    s.head = head(s.tree)
    if (i===0) s.red = s.head
  }
  const paths = git(s.tree,'diff','--no-renames','--name-only','-z',s.base,s.head).split('\0').filter(Boolean)
  if (!paths.every(f=>used.has(f))) throw Error('unexpected changes')
  checkTree(s)
}
export const patch = s => git(s.tree,'diff','--no-ext-diff','--no-textconv','--no-renames','--binary',s.base,s.head)
