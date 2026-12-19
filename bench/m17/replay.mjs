import { performance } from 'node:perf_hooks'
import { pathToFileURL } from 'node:url'
import { cases, version } from './fixtures.mjs'
import { choose } from '../../scripts/automatic.mjs'
import { retrieve } from '../../scripts/context17.mjs'
import { models } from '../../scripts/claude.mjs'
import { compare } from './release.mjs'

// Trusted supervisor events, separate from expected decisions and relevance labels.
const events={
  search:{search:true}, repeated:{failures:2}, ambiguous:{ambiguous:true},
  invalid:{invalid:true}, exhausted:{exhausted:true}, interrupted:{unknownUsage:true},
  conflict:{conflict:true}
}
export function replay(now=()=>performance.now(),measurements={}){
  const rows=cases.map(({id,kind,files,terms,expected,targets},i)=>{
    const ticket={scope:'small',risk:kind==='risky'?'high':'low',files:Object.keys(files)}
    const plans=['fixed','auto'].map(policy=>{
      const plan=choose(ticket,events[kind],[],policy)
      return {policy,...plan,correct:plan.state===expected,
        models:plan.steps.map(role=>models[role]??null),total:null}
    })
    const retrieval=(i%2?['scoped','full']:['full','scoped']).map(mode=>{
      const start=now()
      const result=retrieve({files,required:terms,mode})
      const elapsedMs=now()-start
      const paths=Object.keys(result.files)
      const hits=targets.filter(f=>paths.includes(f)).length
      return {mode,engine:'js',hits,required:targets.length,returned:paths.length,
        complete:result.ok && hits===targets.length,elapsedMs,input:null,output:null,usd:null}
    })
    return {id,kind,plans,retrieval}
  })
  // Selection and lookup do not constitute graded model deliveries.
  const decisions=Object.fromEntries(rows.map(({kind})=>{
    const measured=measurements[kind]??{}
    const arms=['routing','context'].map(factor=>{
      const {control=[],trial=[]}=measured[factor]??{}
      return [factor,compare(control,trial)]
    })
    return [kind,Object.fromEntries(arms)]
  }))
  return {version,synthetic:true,rows,decisions}
}

// Measure the same JS retrieval and label checks in alternating order.
export function timing(now=()=>performance.now()){
  function batch(mode,n){
    let returned=0,hits=0
    const start=now()
    for(let i=0;i<n;i++) for(const {files,terms,targets} of cases){
      const result=retrieve({files,required:terms,mode})
      returned+=Object.keys(result.files).length
      hits+=targets.filter(p=>Object.hasOwn(result.files,p)).length
    }
    return {ms:now()-start,returned,hits}
  }
  const samples={full:[],scoped:[]}
  for(const mode of Object.keys(samples)) batch(mode,100)
  for(let i=0;i<8;i++) for(const mode of i%2?['full','scoped']:['scoped','full'])
    samples[mode].push(batch(mode,1000))
  return samples
}

if(process.argv[1] && pathToFileURL(process.argv[1]).href===import.meta.url)
  console.log(JSON.stringify({...replay(),samples:timing()},null,2))
