import { emptyBucket, emptyRun } from '../../hooks/lib.ts'

export type Change = [string, string | null]
export type Frame = {previous: string | null, stamp:string, skipped:number, changes:Change[]}
export type Search = {version:1, op:'search', symbols:string[], limit:number, frames:Frame[]}

export const sample: Search = {
  version:1, op:'search', symbols:['sum','$x','none'],limit:3,
  frames:[
    {previous:null,stamp:'a',skipped:0,changes:[
      ['src/a.js','sum sum\r\nsum2\r$x = sum()\n// sum'],
      ['test/sum.spec.mjs','const v = sum(1)'],
      ['🚀.js','xsum; sum$; ésumé; $x'],
    ]},
    {previous:'a',stamp:'b',skipped:1,changes:[['src/a.js','// edited'],['test/sum.spec.mjs',null],['renamed.test.js','sum()']]},
    {previous:'b',stamp:'c',skipped:0,changes:[]}
  ]
}
export function workload(count=600):Search {
  const symbols=Array.from({length:24},(_,i)=>'item'+i)
  const file=(i:number)=>'src/module'+i+'.js'
  const code=(i:number)=>Array.from({length:30},(_,j)=>'export const field'+j+' = '+symbols[(i+j)%24]+'(value)').join('\n')
  const frames:Frame[]=[{previous:null,stamp:'0',skipped:0,changes:Array.from({length:count},(_,i)=>[file(i),code(i)])}]
  for (let i=1;i<=6;i++) frames.push({previous:String(i-1),stamp:String(i),skipped:0,changes:[[file(i),code(i+1)]]})
  return {version:1,op:'search',symbols,limit:24,frames}
}

export function telemetry(n=8) {
  const runs=Array.from({length:n},(_,i)=>({
    ...emptyRun(),id:String(i),steps:1,cwd:'/work',repoId:i%3?'C:\\Demo\\.git':'/other',
    branch:'b'+i,taskId:'task'+Math.floor(i/3),experimentId:i%5===0?'trial':'P1-baseline',
    attemptId:'a'+i,reviewCalls:i%4,peakContext:i*13,repeatFailures:i%2,haikuOver100k:i%4,engineCostUsd:i%7?0.012:0,
    models:{'claude-sonnet-5-5':{...emptyBucket(),input:i*11,cacheWrite5m:4,cacheWrite1h:1,cacheRead:2,output:6,requests:1}}
  }))
  const grades=runs.map(({branch,repoId,taskId,experimentId,attemptId},i)=>({branch,repoId,taskId,experimentId,attemptId,pass:i%4!==0}))
  return {runs, grades, currentRepo:'c:/DEMO',merged:['b1','b3','b6']}
}
