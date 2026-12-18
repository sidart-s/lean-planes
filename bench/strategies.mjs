import { artifact } from './artifacts.mjs'
import { cases } from './cases.mjs'
import { probe } from './probe.mjs'
import { request } from './protocol.mjs'
import { appendFileSync, readFileSync, existsSync } from 'node:fs'

const log = artifact('strategies.jsonl')
const saved=existsSync(log)?readFileSync(log,'utf8').trim().split('\n').filter(Boolean).map(JSON.parse):[]
const variants=['fresh','handoff','continued']
for(const [id,symbol,topic] of [['dashboard','pushLog','dashboard log retention'],['cache','bucketCost','token cost calculation']]) {
  const c=cases.find(c=>c.id===id)
  const inspect='Read lib.ts without editing it. Identify the function responsible for '+topic+'. Reply only with its exact name.'
  for (const variant of variants) {
    if (saved.some(r=>r.id===id && r.variant===variant)) continue
    const row=await probe(c,variant,request(c),{inspect,symbol})
    console.log(id,variant,row.outcome,row.runs.map(r=>[r.readCount,r.results]))
    appendFileSync(log,JSON.stringify(row)+'\n')
    if(row.outcome==='ungraded') throw Error('Inspect session boundary before continuing')
  }
  variants.reverse()
}
