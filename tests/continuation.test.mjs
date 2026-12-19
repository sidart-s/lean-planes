import { test } from 'node:test'
import { advance, drive } from '../scripts/continuation.mjs'

const budget={attempts:3,ms:1000,input:100,output:50,usd:1}
const spec={id:'demo',budget,paused:['C','D'],slices:[
  {ticket:'B',dependencies:['A']},{ticket:'A',dependencies:[]},
  {ticket:'C',dependencies:[]},{ticket:'D',dependencies:['C']}]}
const a={id:'one',request:spec,status:'accepted',ticket:{id:'A'},head:'a',
  total:{attempts:1,ms:100,input:10,output:5,usd:0.2}}
const b={...a,id:'two',ticket:{id:'B'},head:'b',total:{...a.total,attempts:2,usd:0.4}}
const next=(rows,parent,integrated=()=>true)=>advance(spec,rows,parent,integrated)
function ok(value){if(!value) throw Error('assertion failed')}
function fails(fn,reason){try{fn()}catch(e){if(e.message===reason)return;throw e}throw Error('expected '+reason)}

test('reverse order, unrelated history, replay and integration',()=>{
  ok(next([{...a,request:{id:'other'}}]).ticket==='A')
  ok(next([a]).result===a)
  fails(()=>next([a],'one',()=>false),'integration required')
  const step=next([a],'one')
  ok(step.ticket==='B' && step.total.usd===0.2)
  ok(next([a,b],'one').result===b)
  fails(()=>next([a,b],'two',head=>head!=='a'),'integration required')
  ok(next([a,b],'two').result.status==='blocked')
  fails(()=>next([{...a,request:{...spec,changed:true}}]),'request id conflict')
  fails(()=>next([a],'wrong'),'unknown continuation')
})
test('no continuation past review, pause, failure or cancellation',()=>{
  for(const status of ['review','paused','failed','cancelled','exhausted','writing'])
    ok(next([{...a,status}],'one').result.status===status)
})
test('unknown and depleted shared allowance fail closed',()=>{
  for(const [k,v] of Object.entries(budget)) for(const value of [null,v,undefined,-1])
    fails(()=>next([{...a,total:{...a.total,[k]:value}}],'one'),'budget exhausted or unknown')
})
test('only preparation and writing checkpoints advance automatically',()=>{
  const steps=['written','review']
  const controller={act:(id,action)=>{ok(id==='one' && action==='step');return {id,status:steps.shift()}}}
  ok(drive(controller,{id:'one',status:'prepared'}).status==='review')
  ok(drive(controller,{status:'paused'}).status==='paused')
})

test('completed requests replay without another dispatch or duplicate charges',()=>{
  const clear={...spec,slices:spec.slices.slice(0,2),paused:[]}
  const rows=[a,b].map(r=>({...r,request:clear}))
  for(let i=0;i<2;i++){
    const end=advance(clear,rows,'two',()=>true).result
    ok(end.status==='complete' && end.completed.join()==='A,B' && end.total.usd===0.4)
  }
})
