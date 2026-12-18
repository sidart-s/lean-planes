// Offline tool trial. There is deliberately no live policy switch here.
import { writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { cases } from './cases.mjs'
import { holdouts } from './holdouts.mjs'
import { source, verify } from './verify.mjs'

export function seed(text) {
  const key='repoKey(x.repoId), x.taskId'
  if (text.split(key).length!==2) throw Error('repository identity seed drift')
  return text.replace(key,'x.taskId')
}
export function decision(rows) {
  const keys=new Set([...cases.flatMap(c=>[c.id+'/red',c.id+'/green']),'repos/omission'])
  for (const r of rows) {
    if (!keys.delete(r.id+'/'+r.variant)) return 'blocked'
    const expected=r.variant==='green'?'pass':'fail'
    if (r.primary!==(r.variant==='red'?'fail':'pass')) return 'blocked'
    if (Object.hasOwn(holdouts,r.id) && !['pass','fail'].includes(r.holdout)) return 'blocked'
    if (r.variant==='green' && r.holdout==='fail') return 'blocked'
    if (r.baseline!==expected || r.trial!==expected || [r.primary,r.holdout,r.probe].includes('error')) return 'blocked'
    if (r.variant==='omission' && (r.primary!=='pass'||r.holdout!=='fail'||r.probe!=='fail')) return 'blocked'
    if (r.id==='repos' && r.variant==='green' && r.probe!=='pass') return 'blocked'
  }
  return keys.size?'blocked':'human-review'
}
export function replay() {
  const rows=[]
  function sample(c,variant,text) {
    const primary=verify(c,text)
    const probe=c.id==='repos' && primary==='pass'?verify({id:'m8-isolation'},text):null
    const holdout=Object.hasOwn(holdouts,c.id)?verify({id:'holdout-'+c.id},text):null
    const baseline=primary==='pass' && (!holdout||holdout==='pass')?'pass':'fail'
    const trial=probe && probe!=='pass'?'fail':baseline
    rows.push({id:c.id,variant,expected:variant==='green'?'pass':'fail',primary,probe,holdout,baseline,trial})
  }
  for (const c of cases) {
    sample(c,'red',source(c))
    sample(c,'green',source(c,c.reference))
  }
  const repos=cases.find(c=>c.id==='repos')
  sample(repos,'omission',seed(source(repos,repos.reference)))
  return {policy:'baseline',candidate:'extra repository identity check after primary',decision:decision(rows),
    rollback:'Keep the original primary and held-out checks. Omit m8-isolation.',
    costPerVerified:null,modelUsage:null,rows}
}
if (process.argv[1] && pathToFileURL(process.argv[1]).href===import.meta.url) {
  const r=replay()
  if (process.argv.includes('--save')) writeFileSync(new URL('../evidence/m8-trial.json',import.meta.url),JSON.stringify(r,null,2)+'\n')
  console.log(JSON.stringify(r))
  if (r.decision==='blocked') process.exitCode=1
}
