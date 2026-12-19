import { DatabaseSync } from 'node:sqlite'
import { existsSync } from 'node:fs'
import { begin, finishAttempt, interrupted } from './journal.mjs'
import { manifest } from './snapshot.mjs'
import { randomUUID } from 'node:crypto'
import { mkdirSync, readFileSync, realpathSync, writeFileSync, renameSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { select, checkTree, askWriter, applyProposal, patch, hash, git } from './slice.mjs'
import { grade } from './grade.mjs'
import { outside } from './runner.mjs'
import { advance, drive } from './continuation.mjs'
import { observe, current } from './acceptance.mjs'
import { combine, proof, visible } from './independent.mjs'
import { assessVerdict } from './verdict.mjs'

function observation(s,report,policy) {
  const names=git(s.tree,'diff','--no-renames','--name-only','-z',s.base,s.head)
  return observe(report,names.split('\0').filter(Boolean),hash,'local',policy)
}

const closed = new Set(['accepted','failed','cancelled','exhausted'])
const busy = new Set(['preparing','writing','verifying','accepting'])
const dimensions = ['input','output','usd']
function remaining(s) {
  const active = s.since ? Math.max(0,Date.now()-s.since) : 0
  return Object.fromEntries([...dimensions,'ms'].map(k=>[k,s.options.limits[k]-s.total[k]-(k==='ms'?active:0)]))
}
function save(path,text) {
  const temp = path+'.'+randomUUID()
  writeFileSync(temp,text,{mode:0o600,flag:'wx'})
  renameSync(temp,path)
}
function charge(s,usage) {
  if (!usage || !dimensions.every(k=>Number.isFinite(usage[k]) && usage[k]>=0 &&
    (k==='usd' || Number.isSafeInteger(usage[k])))) throw Error('missing usage')
  s.usage = {}
  for (const k of dimensions) {
    s.usage[k]=usage[k]
    s.total[k]+=usage[k]
  }
}
function lostUsage(s) {
  for (const k of dimensions) s.total[k]=null
}
function verify(s) {
  const [reproducer,suite,...heldout] = s.ticket.verify
  const result = grade({worktree:s.tree,configPath:s.options.runner,base:s.base,red:s.red,
    workerFiles:s.options.worker && manifest(s.options.worker.files,s.ticket.files,s.options.protect),
    reproducer,suite,heldout,protect:s.options.protect,proveRed:true,independent:s.independent,
    deadline:Date.now()+remaining(s).ms})
  if(s.independent){
    result.rejection=proof(s,result)
    result.checks.independent=!result.rejection
    if(result.rejection) result.pass=false
  }
  checkTree(s)
  s.grade = result
  return result.pass && result.level==='full'
}
function evidence(s) {
  return {id:s.id,ticket:s.ticket,base:s.base,red:s.red,head:s.head,total:s.total,usage:s.usage,
    grade:s.grade,plan:s.plan,risks:['Confirm the red failure and all grader review items.',
      'Review coverage and scope. Worktree isolation does not sandbox execution.',
      'Publication, integration and deployment require separate human authorization.'],
    audit:s.audit,prior:s.prior,limits:s.options.limits,runnerBinding:s.pins,patchHash:hash(patch(s))}
}
function alive(pid) {
  try { process.kill(pid,0); return true } catch(err) { return err.code!=='ESRCH' }
}

// One global active slot, including paused jobs and pending reviews. Each process
// claims its phase durably before any side effect. Never hold a DB lock over a child.
export function factory(dir,home=join(homedir(),'.lean-planes','factory'),acceptanceMode='observe') {
  const root = realpathSync(dir)
  const repo = realpathSync(git(root,'rev-parse','--path-format=absolute','--git-common-dir').trim())
  mkdirSync(home,{recursive:true,mode:0o700})
  home = realpathSync(home)
  if (!outside(home,root)) throw Error('factory storage must be outside the repository')
  const db = new DatabaseSync(join(home,'factory.db'))
  db.exec('PRAGMA busy_timeout=5000; CREATE TABLE IF NOT EXISTS jobs(id TEXT PRIMARY KEY, root TEXT, active INTEGER UNIQUE, data TEXT, intent TEXT)')
  function transaction(fn) {
    db.exec('BEGIN IMMEDIATE')
    try { const result=fn(); db.exec('COMMIT'); return result }
    catch(err) {db.exec('ROLLBACK'); throw err}
  }
  function get(id) {
    const row = db.prepare('SELECT data FROM jobs WHERE id=? AND root=?').get(id,repo)
    if (!row) throw Error('unknown job')
    return JSON.parse(row.data)
  }
  function record(s,status,reason) {
    if(!busy.has(status)) finishAttempt(s,status,reason)
    s.status=status
    s.audit.push({at:new Date().toISOString(),status,reason})
    db.prepare('UPDATE jobs SET data=?, active=?, intent=NULL WHERE id=?').run(JSON.stringify(s),closed.has(status)?null:1,s.id)
    return s
  }
  function claim(s,status) {
    s.pid=process.pid
    s.since=Date.now()
    const reserve=remaining(s)
    reserve.ms=Math.max(0,reserve.ms)
    reserve.attempts=status==='writing'?1:0
    begin(s,randomUUID(),status,reserve)
    return record(s,status)
  }
  function stopClock(s) {
    s.total.ms+=Math.max(0,Date.now()-s.since)
    delete s.pid
    delete s.since
  }
  function finish(s,next,reason) {
    return transaction(()=>{
      const persisted=get(s.id)
      const lease=persisted.journal?.at(-1)
      if(!lease || lease.result || lease.id!==s.journal.at(-1).id || persisted.status!==s.status)
        throw Error('stale attempt')
      const {intent} = db.prepare('SELECT intent FROM jobs WHERE id=?').get(s.id)
      stopClock(s)
      if (s.total.ms>=s.options.limits.ms) next='exhausted'
      if (intent==='cancel') next='cancelled'
      else if (intent==='pause' && !closed.has(next)) {s.resume=next; next='paused'}
      if (s.grade) {
        const report = {...evidence(s),request:s.request,outcome:next}
        if (s.request && s.acceptanceMode!=='supervised') {
          report.observation=observation(s,report)
          s.observed=true
        }
        s.digest=hash(JSON.stringify(report))
        save(join(s.dir,'change.patch'),patch(s))
        save(join(s.dir,'review.json'),JSON.stringify({...report,digest:s.digest},null,2))
      }
      return record(s,next,reason)
    })
  }
  function run(s) {
    let next,reason
    try {
      if (s.status==='preparing') {
        if(!existsSync(s.dir)) mkdirSync(s.dir,{mode:0o700})
        if(realpathSync(s.dir)!==s.dir) throw Error('stale inputs')
        if(!existsSync(s.tree)) git(root,'worktree','add','--detach','-q',s.tree,s.base)
        if(realpathSync(s.tree)!==s.tree ||
          realpathSync(git(s.tree,'rev-parse','--path-format=absolute','--git-common-dir').trim())!==repo)
          throw Error('stale inputs')
        checkTree(s)
        next='prepared'
      } else {
        checkTree(s)
        if (remaining(s).ms<=0) next='exhausted'
        else if (s.status==='writing') {
          const allowance=remaining(s)
          if (allowance.ms<=0) return finish(s,'exhausted')
          s.total.attempts++
          const proposal=askWriter(s,allowance)
          charge(s,proposal.usage)
          if (Object.values(remaining(s)).some(n=>n<=0)) next='exhausted'
          else {
            checkTree(s)
            applyProposal(s,s.independent ? combine(s,proposal) : proposal)
            next='written'
          }
        } else {
          next=verify(s)?'review':'failed'
          if (next==='failed') reason='verification rejected'
        }
      }
    } catch (err) {
      if (s.status==='writing' && !s.usage && s.total.attempts>s.priorAttempts) lostUsage(s)
      next='failed'
      // Keep arbitrary child output, filenames and command lines out of the journal.
      const known=['missing usage','invalid scope','invalid independent proposal','missing changes','stale inputs','adapter did not complete',
        'unsupported source','binary source','link in scope','unexpected changes']
      reason=s.status+' failed: '+(known.includes(err.message)?err.message:'inspect inputs, scope and worktree')
    }
    return finish(s,next,reason)
  }
  function start(options,generated,after) {
    let reused=false
    const s=transaction(()=>{
      let history=db.prepare('SELECT data FROM jobs WHERE root=? ORDER BY rowid').all(repo).map(r=>JSON.parse(r.data))
      const unresolved=history.some(r=>dimensions.some(k=>r.total?.[k]===null))
      let step
      if (generated) {
        step=advance(generated,history,after,head=>{
          try { git(root,'merge-base','--is-ancestor',head,'HEAD'); return true }
          catch { return false }
        })
        if(step.result) {
          reused=true
          return step.result
        }
        history=step.rows
        options={...options,ticket:step.ticket}
      } else history=history.filter(r=>!r.request)
      if(unresolved) throw Error('budget exhausted or unknown')
      if (db.prepare('SELECT id FROM jobs WHERE active=1').get()) throw Error('factory busy')
      const plan=select(root,options,history,generated)
      if (generated) {
        if (history.some(r=>r.pins!==plan.pins || JSON.stringify(r.options)!==JSON.stringify(plan.options)))
          throw Error('request id conflict')
        plan.request=generated
        plan.acceptanceMode=acceptanceMode
        if(!generated.slices.find(x=>x.ticket===plan.ticket.id)?.design)
          throw Error('missing independent design')
        plan.independent=true
        if(step.total) plan.total=step.total
      }
      const id=randomUUID(), dir=join(home,id)
      const prior=history.filter(r=>r.ticket.id===plan.ticket.id && r.base===plan.base).map(r=>r.id)
      db.prepare('INSERT INTO jobs(id,root,active) VALUES(?,?,1)').run(id,repo)
      return claim({...plan,id,dir,tree:join(dir,'tree'),head:plan.base,audit:[],prior,
        priorAttempts:plan.total.attempts},'preparing')
    })
    if(reused) return s
    const state=run(s)
    return generated ? drive({act},state) : state
  }
  function act(id,action,digest,verdict,expectedRevision) {
    let dispatch=false
    const selected=transaction(()=>{
      const s=get(id)
      if (expectedRevision!==undefined && expectedRevision!==s.audit.length) throw Error('stale job')
      if (closed.has(s.status)) throw Error('job is closed')
      if (busy.has(s.status)) {
        if (action==='recover') {
          if (alive(s.pid)) throw Error('owner still running')
          const phase=s.status
          const target=interrupted(s)
          stopClock(s)
          if (phase==='writing') {
            s.total.attempts=Math.max(s.total.attempts,(s.priorAttempts??0)+1)
            lostUsage(s)
          }
          const intent=db.prepare('SELECT intent FROM jobs WHERE id=?').get(id).intent
          if (intent==='cancel') return record(s,'cancelled','interrupted')
          if (target==='blocked') return record(s,'failed','interrupted '+phase+' requires reconciliation')
          if (target==='retry') {
            s.resume='retry'
            return record(s,'paused','interrupted preparation')
          }
          try {checkTree(s)} catch {return record(s,'failed','stale checkpoint')}
          s.resume=target
          return record(s,'paused','interrupted '+phase)
        }
        if (action==='pause'||action==='cancel') {
          db.prepare("UPDATE jobs SET intent=? WHERE id=? AND COALESCE(intent,'')!='cancel'").run(action,id)
          return {...s,pending:db.prepare('SELECT intent FROM jobs WHERE id=?').get(id).intent}
        }
        throw Error('job busy')
      }
      if (action==='cancel') return record(s,'cancelled')
      if (action==='pause' && ['prepared','written'].includes(s.status)) {
        s.resume=s.status
        return record(s,'paused')
      }
      if (action==='resume' && s.status==='paused') {
        if(s.resume==='retry'){
          if(remaining(s).ms<=0) return record(s,'exhausted','preparation budget spent')
          dispatch=true
          return claim(s,'preparing')
        }
        checkTree(s)
        return record(s,s.resume)
      }
      if (action==='step' && ['prepared','written'].includes(s.status)) {
        dispatch=true
        return claim(s,s.status==='prepared'?'writing':'verifying')
      }
      if (action==='approve' && s.status==='review' && digest && s.digest===digest) {
        // No external effect. Lease and result commit together or both roll back.
        s.journal??=[]
        begin({...s,pid:process.pid,since:Date.now()},
          randomUUID(),'accepting',{input:0,output:0,usd:0,attempts:0,ms:0})
        checkTree(s)
        const {digest:stored,...report}=JSON.parse(readFileSync(join(s.dir,'review.json'),'utf8'))
        if (!s.grade?.pass || s.grade.level!=='full' || stored!==digest || hash(JSON.stringify(report))!==digest ||
            report.patchHash!==hash(patch(s)) || report.patchHash!==hash(readFileSync(join(s.dir,'change.patch'))))
          throw Error('changed evidence')
        if (s.observed && !current(report.observation,observation(s,{
          ...evidence(s),request:s.request,outcome:report.outcome
        },report.observation?.binding?.version))) throw Error('stale observation')
        if(s.independent){
          const required=s.request.slices.find(x=>x.ticket===s.ticket.id).design.requireReview
          const changed=new Set(git(s.tree,'diff','--no-renames','--name-only','-z',s.base,s.head).split('\0'))
          const paths=Object.fromEntries(visible(s).files.filter(f=>changed.has(f))
            .map(f=>[f,git(s.tree,'show',s.head+':'+f)]))
          const result=assessVerdict({digest,required,verdict,paths})
          if(!result.ok) return record(s,'review',result.reason+' '+digest)
          if(verdict) s.verdict=verdict
        }
        return record(s,'accepted','human approved local review '+digest)
      }
      throw Error('unsupported transition or incorrect approval digest')
    })
    return dispatch?run(selected):selected
  }
  return {start,get,act,close:()=>db.close(),list:()=>db.prepare('SELECT id FROM jobs WHERE root=? ORDER BY rowid').all(repo)
    .map(({id})=>{const {ticket,status}=get(id);return {id,ticket:ticket.id,status}})}
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href===import.meta.url) {
  const [action,arg,digest]=process.argv.slice(2)
  const f=factory(process.cwd())
  try {
    if (action==='start' && (!arg || !outside(arg,process.cwd()))) throw Error('use an external trusted job configuration')
    const r=action==='start'?f.start(JSON.parse(readFileSync(arg,'utf8'))):
      action==='list'?f.list():action==='status'?f.get(arg):f.act(arg,action,digest)
    console.log(JSON.stringify(r,null,2))
    if (['failed','exhausted','cancelled'].includes(r.status) ||
      (action==='approve' && r.status!=='accepted')) process.exitCode=1
  } catch(err) { console.error(err.message); process.exitCode=2 }
  finally {f.close()}
}
