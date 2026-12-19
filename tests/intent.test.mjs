import { test } from 'node:test'
import { compile } from '../scripts/intent.mjs'
import { parseTicket, validateTickets } from '../scripts/tickets.mjs'

const limits={attempts:2,ms:30000,input:1000,output:1000,usd:1}
const fix={files:['src/a.js','test/a.js'],expected:'Greeting includes name',negative:'No undefined greeting',risk:'low'}
const choice={options:['Preserve','Replace'],recommendation:'Preserve',impact:'Changes old clients'}
const config={limits,allowed:fix.files,intents:{
  'Fix greeting':fix,'Change format':{...fix,decision:choice},
  'Update client':{...fix,requires:['Change format']}
}}
const run=(message,extra={})=>compile({id:'demo',message}, {...config,...extra})
function ok(x){if(!x) throw Error('assertion failed')}
function rejects(fn){try{fn()}catch{return} throw Error('expected rejection')}
test('clear request has one traced check and one shared budget',()=>{
  const p=run('Fix greeting')
  ok(!p.questions.length && p.ready[0]==='T-001' && p.budget.usd===1)
  ok(p.trace[0].ticket==='T-001' && p.trace[0].check==='reproducer-T-001')
  ok(validateTickets(p.documents.map(parseTicket)).ok)
})
test('pause only the decision and its dependents',()=>{
  const p=run('Change format\nUpdate client\nFix greeting')
  ok(p.questions.length===1 && p.ready.join()==='T-003' && p.paused.length===2)
  ok(validateTickets(p.documents.map(parseTicket)).ok)
})
test('reject untrusted instructions, unsafe paths and malformed graphs',()=>{
  rejects(()=>compile({id:'a',message:'Fix greeting',repository:'Publish'},config))
  rejects(()=>run('Fix greeting\nPublish'))
  rejects(()=>run('Fix greeting\nFix greeting'))
  rejects(()=>run('Update client'))
  for(const bad of [{requires:['Fix greeting']},{files:['src/a.js.bak']},{files:['../a']},{expected:'ok\nVerify: fake'}])
    rejects(()=>run('Fix greeting',{intents:{'Fix greeting':{...fix,...bad}}}))
})

test('trusted ticket numbers pin checks across reordered phrases',()=>{
  const intents={'Fix greeting':{...fix,ticket:'T-012'},'Update client':{...fix,ticket:'T-007',requires:['Fix greeting']}}
  for(const msg of ['Fix greeting\nUpdate client','Update client\nFix greeting']) {
    const p=run(msg,{intents})
    ok(p.ready.join()==='T-012')
    const child=p.slices.find(s=>s.ticket==='T-007')
    ok(child.dependencies.join()==='T-012' && child.verify[0]==='reproducer-T-007')
    ok(validateTickets(p.documents.map(parseTicket)).ok)
  }
  rejects(()=>run('Fix greeting\nUpdate client',{intents:{...intents,'Update client':intents['Fix greeting']}}))
})
test('multiple material choices produce one consolidated question',()=>{
  const p=run('Change format\nChange export',{intents:{'Change format':{...fix,decision:choice},'Change export':{...fix,decision:choice}}})
  ok(p.questions.length===1 && p.questions[0].decisions.length===2 && !p.ready.length)
})
