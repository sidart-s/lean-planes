import { artifact } from './artifacts.mjs'
import { probe } from './probe.mjs'
import { tasks, template, acceptsReview } from './prompts.mjs'
import { existsSync, readFileSync, appendFileSync } from 'node:fs'

const log = artifact('prompts.jsonl')
const saved = existsSync(log)?readFileSync(log,'utf8').trim().split('\n').filter(Boolean).map(JSON.parse):[]
for (const [kind,c] of Object.entries(tasks)) {
  const order=kind==='feature'?['targeted','full']:['full','targeted']
  for(const variant of order) {
    if(saved.some(r=>r.id===c.id && r.variant===variant)) continue
    const prompt=template(kind,c.request,variant==='full')
    const row=await probe(c,variant,prompt,kind==='review'?{review:acceptsReview}:{})
    console.log(kind,variant,row.outcome,row.runs[0].results)
    appendFileSync(log,JSON.stringify(row)+'\n')
    if(row.outcome==='ungraded') throw Error('Inspect incomplete session')
  }
}
