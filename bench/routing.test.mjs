import test from 'node:test'
import assert from 'node:assert/strict'
import { route, reviewRequired } from '../scripts/routing.ts'

const small={scope:'small',risk:'low',files:['src/cart.ts']}
test('adaptive skips optional work only for small low-risk changes',()=>{
  assert.deepEqual(route(small,'adaptive').steps,['writer'])
  assert.deepEqual(route({...small,scope:'broad'},'adaptive').steps,['explorer','writer','reviewer'])
  assert.deepEqual(route(small,'fixed').steps,['explorer','writer','reviewer'])
  assert.match(route(small,'adaptive').reason,/small/)
})
test('mandatory review overrides a low label before and after edits',()=>{
  for(const mode of ['fixed','adaptive']) {
    assert(route({...small,risk:'high'},mode).steps.includes('reviewer'))
    assert(route({...small,files:['src/Auth/login.ts']},mode).steps.includes('reviewer'))
    const p=route(small,mode,['payments'])
    assert(reviewRequired(p,['src\\payments\\fee.ts'],['payments']))
    assert(reviewRequired(p,['auth/check.ts'],['payments']))
  }
})
test('unknown scope, risk and unsafe paths go to a person',()=>{
  for (const t of [{}, {...small,risk:'unknown'}, {...small,files:['../app']}, {...small,scope:'unclear'}])
    assert.deepEqual(route(t,'adaptive').steps,['human'])
})

import { fingerprint, change, hypothesisKey } from '../scripts/failures.ts'
const base={test:'cart totals',location:'src/cart.ts:13:2',diagnostic:'expected 4 received 3 (44ms)'}
test('diagnostic identity ignores timing and separators but respects test, line and values',()=>{
  const initial=fingerprint(base)
  assert.equal(initial,fingerprint({...base,location:'src\\cart.ts:13:2',diagnostic:'expected  4 received 3 (6.2ms)'}))
  for(const delta of [{test:'refund'},{location:'src/cart.ts:14:2'},{diagnostic:'expected 4 received 2'}])
    assert.notEqual(initial,fingerprint({...base,...delta}))
  assert(!initial.includes('cart'))
})
test('reordering, duplicates, net progress, regressions and diagnostic changes differ',()=>{
  assert.equal(change(['a','b'],['b','a','a']),'equivalent')
  assert.equal(change(['a','b'],['a']),'progress')
  assert.equal(change(['a'],['a','c']),'regression')
  assert.equal(change(['a','b'],['c']),'changed')
  assert.equal(change([],['a']),'initial')
})
test('an empty or cosmetically changed hypothesis cannot unlock another attempt',()=>{
  assert.throws(()=>hypothesisKey(' ... '))
  assert.equal(hypothesisKey('Check null input!'),hypothesisKey(' check   NULL input.'))
  assert.notEqual(hypothesisKey('Check null input'),hypothesisKey('Check the date parser'))
})

import { execute } from '../scripts/loop.ts'
const ticket={...small,id:'cart',goal:'Correct cart calculation',hypothesis:'Discount applied twice'}
const config={policy:'adaptive',limits:{retries:2,usd:1,ms:1000,input:500,output:200}}
function sim(checks, overrides={}) {
  const calls=[]
  let time=0
  const host={
    now:()=>time,
    call(role,context) {
      time+=10
      calls.push([role,context.remaining])
      return {ok:true,approved:true,note:'src/cart.ts:13',usage:{usd:0.1,input:60,output:30},...overrides[role]}
    },
    verify:()=>checks.shift(),
    ...overrides.host,
  }
  return {host,calls}
}
const pass={passed:true,changed:['src/cart.ts'],failures:[]}
const failed=(hypothesis,failures=[base])=>({...pass,passed:false,failures,hypothesis})
test('an equivalent retry needs a new hypothesis and cannot cycle',()=>{
  const {host,calls}=sim([failed('Tax rounding'),failed('discount applied twice!')])
  const result=execute(ticket,config,host)
  assert.equal(result.reason,'hypothesis')
  assert.equal(calls.length,2)
  assert.equal(result.checks[1].change,'equivalent')
  assert.match(result.handoff,/hypothesis/)
  assert(!JSON.stringify(result).includes('received 3'))
})
test('new diagnostics can progress but cannot defeat the retry limit',()=>{
  const {host,calls}=sim([failed('second'),failed('third',[{...base,test:'tax'}]),failed('fourth',[{...base,test:'total'}])])
  const result=execute(ticket,config,host)
  assert.equal(result.reason,'retries')
  assert.equal(result.checks[1].change,'changed')
  assert.equal(calls.length,3)
  assert.equal(result.retries,2)
})
test('fixed stages share the same clock and cost, unknown cost stops dispatch',()=>{
  const {host,calls}=sim([pass])
  const r=execute(ticket,{...config,policy:'fixed'},host)
  assert.equal(r.status,'verified')
  assert.equal(r.firstPass,true)
  assert.deepEqual(calls.map(x=>x[0]),['explorer','writer','reviewer'])
  assert.equal(calls[2][1].ms,980)
  assert.equal(calls[2][1].usd,0.8)
  for (const [k,n] of [['usd',0.1],['ms',10]]) {
    const s=sim([pass])
    const stop=execute(ticket,{...config,policy:'fixed',limits:{...config.limits,[k]:n}},s.host)
    assert.equal(stop.reason,k)
    assert.equal(s.calls.length,1)
    assert(stop.handoff.includes('cart'))
  }
  assert.equal(execute(ticket,config,sim([pass],{writer:{usage:null}}).host).reason,'usage')
})
test('required review must approve and failures cannot be declared done',()=>{
  const risk={...ticket,risk:'high'}
  assert.equal(execute(risk,config,sim([pass],{reviewer:{approved:false}}).host).reason,'review')
  assert.equal(execute(risk,config,sim([pass],{reviewer:{ok:false}}).host).status,'handoff')
  assert.equal(execute(ticket,config,sim([{...pass,passed:false}]).host).reason,'verification')
  assert.equal(execute(ticket,config,sim([{...pass,changed:['other.ts']}]).host).reason,'scope')
})

import { preflight, runTicket } from '../scripts/ticket.mjs'
const md = '# T-007: Fix cart\nScope: small\nRisk: low\nFiles likely touched: src/cart.ts\nHypothesis: Discount applied twice\nDone when:\n  - cart test passes'
test('ticket preflight assigns a single envelope and defaults to a fixed schedule',()=>{
  const pre=preflight(md)
  assert.equal(pre.config.policy,'fixed')
  assert.equal(pre.ticket.id,'T-007')
  assert.deepEqual(pre.ticket.files,['src/cart.ts'])
  assert.deepEqual(preflight(md,{policy:'adaptive'}).plan.steps,['writer'])
  assert(preflight(md.replace('low','high'),{policy:'adaptive'}).plan.steps.includes('reviewer'))
  assert(preflight(md.replace('small','broad'),{policy:'adaptive'}).config.limits.input>pre.config.limits.input)
})
test('ambiguous or unsafe tickets consume no model calls',()=>{
  for(const text of ['',md.replace('Risk: low',''),md+'\nRisk: high',md.replace('small','?'),
    md.replace('src/cart.ts','.env'),md.replace('src/cart.ts','../a.ts'),md.replace('Done when:','')]){
    const {host,calls}=sim([pass])
    assert.equal(runTicket(text,{policy:'adaptive'},host).reason,'human')
    assert.equal(calls.length,0)
  }
})
test('token allowance spans every role and retry, including cached inputs',()=>{
  for(const [k,n] of [['input',120],['output',60]]) {
    const {host,calls}=sim([pass])
    const r=runTicket(md,{policy:'fixed',limits:{[k]:n}},host)
    assert.equal(r.reason,k)
    assert.equal(calls.length,2)
    assert.equal(calls[1][1][k],n/2)
    const retry=sim([failed('different tax rule'),pass])
    assert.equal(runTicket(md,{policy:'adaptive',limits:{[k]:n}},retry.host).reason,k)
    const zero=sim([pass])
    assert.equal(runTicket(md,{policy:'adaptive',limits:{[k]:0}},zero.host).reason,k)
    assert.equal(zero.calls.length,0)
  }
})

import { counters } from '../scripts/claude.mjs'
import { cases } from './cases.mjs'
import { source, verify } from './verify.mjs'
import { holdouts } from './holdouts.mjs'
test('missing cost or missing cache coverage is never counted as free',()=>{
  const result={usage:{input_tokens:10,cache_read_input_tokens:30,cache_creation_input_tokens:20,output_tokens:9},total_cost_usd:0.03}
  assert.deepEqual(counters(result),{input:60,output:9,usd:0.03})
  assert.equal(counters({...result,usage:{...result.usage,input_tokens:Number.MAX_SAFE_INTEGER}}),null)
  assert.equal(counters({...result,total_cost_usd:null}),null)
  assert.equal(counters({...result,usage:{...result.usage,cache_read_input_tokens:undefined}}),null)
})
test('each hidden acceptance probe catches its defect and accepts the reference',()=>{
  for(const id of Object.keys(holdouts)) {
    const c=cases.find(x=>x.id===id)
    const testCase={id:'holdout-'+id}
    assert.equal(verify(testCase,source(c)),'fail',id)
    assert.equal(verify(testCase,source(c,c.reference)),'pass',id)
  }
})

test('progress still consumes a retry and review runs only on the final candidate',()=>{
  const {host,calls}=sim([failed('Check rounding',[base,{...base,test:'refund'}]),failed('Check negative tax'),pass])
  const r=execute({...ticket,risk:'high'},config,host)
  assert.equal(r.status,'verified')
  assert.equal(r.firstPass,false)
  assert.deepEqual(r.checks.map(x=>x.change),['initial','progress','resolved'])
  assert.deepEqual(calls.map(([role])=>role),['writer','writer','writer','reviewer'])
  assert.deepEqual(calls.map(([,ctx])=>ctx.retries),[2,1,0,0])
})
test('review cannot be skipped when the writer consumes the remaining allowance',()=>{
  const {host,calls}=sim([pass])
  const r=runTicket(md,{policy:'adaptive',protectedPaths:['CART.ts'],limits:{output:30}},host)
  assert.equal(r.status,'handoff')
  assert.equal(r.reason,'output')
  assert.deepEqual(calls.map(([role])=>role),['writer'])
})
test('missing evidence, malformed checks, exceptions and duplicate paths stop safely',()=>{
  assert.equal(runTicket(md,{policy:'fixed'},sim([pass],{explorer:{note:'I think it is fixed'}}).host).reason,'agent')
  assert.equal(runTicket(md,{policy:'adaptive'},sim([{...pass,failures:[base]}]).host).reason,'verification')
  assert.equal(runTicket(md,{policy:'adaptive'},sim([],{host:{call(){throw Error('private message')}}}).host).reason,'usage')
  assert.deepEqual(preflight(md.replace('src/cart.ts','src/cart.ts, src/cart.ts')).plan.steps,['human'])
})
test('failed, unmetered or over-budget reviewer cannot record approval',()=>{
  for(const reviewer of [{ok:false},{usage:null},{usage:{input:500,output:1,usd:0.1}}]){
    const {host}=sim([pass],{reviewer})
    const result=execute(ticket,{...config,policy:'fixed'},host)
    assert.equal(result.status,'handoff')
    assert.equal(result.calls.at(-1).role,'reviewer')
    assert.equal(result.calls.at(-1).approved,false)
  }
  const {host}=sim([pass])
  assert.equal(execute(ticket,{...config,policy:'fixed'},host).calls.at(-1).approved,true)
})
