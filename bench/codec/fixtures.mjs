import { readFileSync } from 'node:fs'

// Only public, allowlisted M3 fields cross the boundary. No transcript, command or path.
const p1 = readFileSync(new URL('../../evidence/m3-runs.jsonl', import.meta.url), 'utf8')
  .trim().split('\n').map(JSON.parse).filter(r => r.trial === 1 && r.arm === 'P1')

export const records = p1.map(r => ({
  task:r.id, outcome:r.outcome, reads:r.reads, errors:r.toolErrors,
  outputTokens:r.usage.output, elapsedMs:r.elapsedMs
}))

export const fixtures = [
  { id:'uniform', data:records, question:'Which task failed?', answer:'repos' },
  { id:'nested', data:{phase:'P1', totals:{passed:9,failed:1}, costs:{currency:'USD',complete:true}},
    question:'How many failed?', answer:'1' },
  { id:'multiline', data:{status:'failed',location:'src/cart.ts:27',message:'Expected: "ok", received: false\n  at cart.ts:27\n  at test.ts:9'},
    question:'What is the location field?', answer:'src/cart.ts:27' },
  { id:'unicode', data:[{task:'東京',outcome:'完了'},{task:'café ☕',outcome:'保留'},{task:'दिल्ली',outcome:'完了'}],
    question:'Which task has outcome 保留?', answer:'café ☕' },
  { id:'empty', data:{owner:'',cost:null,errors:[],flags:{},passed:false,count:0},
    question:'Which field is null?', answer:'cost' },
  { id:'small', data:{ok:true},question:'What is ok?',answer:'true' }
]

// Display-only summaries. Escape tabs and newlines and retain null and empty values.
export function plain(data, path='') {
  if (Array.isArray(data) && data.length) {
    const keys=Object.keys(data[0])
    return [keys.join('\t'),...data.map(r=>keys.map(k=>JSON.stringify(r[k])).join('\t'))].join('\n')
  }
  if (data && typeof data==='object' && Object.keys(data).length)
    return Object.entries(data).map(([k,v])=>plain(v,path?path+'.'+k:k)).join('\n')
  return path+'='+JSON.stringify(data)
}

export function question(c, payload) {
  return 'Answer from this summary. Return only the exact value, with no surrounding quotes or explanation.\n'+c.question+'\n'+payload
}
