import { tickets, limits, durations } from './fixtures.mjs'
import { schedule } from '../../scripts/m18/schedule.mjs'

// Both clocks simulate writers. The timed arm waits for real timers.
export async function replay({width,items=tickets,event='',cap=limits,timed=false}={}){
  let now=0,peak=0,active=0,stale=false,seq=0
  const signal={aborted:false},calls=[],open=new Set(),combined=[]
  const snapshots=new Map(),patches=new Map()
  const trees={
    fresh:()=>!stale,
    open(id,commits){
      if(event==='conflict' && commits.includes('B')) throw Error('integration conflict')
      const tree=id+'-'+(++seq)
      if(id==='integration') combined.push(...commits)
      snapshots.set(tree,Object.fromEntries(commits.map(c=>[c,patches.get(c)])))
      open.add(tree)
      return tree
    },
    close(tree){if(!open.delete(tree)) throw Error('unknown tree')}
  }
  const host={trees,now:timed?Date.now:()=>now,
    async write(ticket,tree,attempt){
      if(!open.has(tree)) throw Error('missing writer tree')
      const {id,budget}=ticket
      calls.push(id)
      const finish=now+durations[id]
      peak=Math.max(peak,++active)
      if(timed) await new Promise(resolve=>setTimeout(resolve,durations[id]))
      else await Promise.resolve()
      now=Math.max(now,finish)
      active--
      if(id==='B' && event==='cancel') signal.aborted=true
      if(id==='C' && event==='stale') stale=true
      if(event==='retry' && attempt===1) return {usage:budget,retry:true}
      if(id==='B' && event==='failed') return {usage:budget}
      const state=snapshots.get(tree)
      state[id]=id==='A'?(xs=>xs.reduce((a,b)=>a+b,0)):
        id==='B'?(n=>Math.floor(n/10)):
        (xs=>state.A(xs)-state.B(state.A(xs)))
      patches.set(id,state[id])
      return {commit:id,usage:id==='B' && event==='unknown'?null:budget}
    },
    check(tree,id){
      if(!open.has(tree)) throw Error('missing check tree')
      if(tree.startsWith('integration-') && event===id) return false
      const s=snapshots.get(tree)
      if(id==='suite') return s.C([50,50])===90 && s.C([7,4])===10
      const [kind,key]=id.split('-')
      const hidden=kind==='heldout'
      if(key==='A') return hidden?s.A([])===0:s.A([3,4])===7
      if(key==='B') return hidden?s.B(19)===1:s.B(20)===2
      return hidden?s.C([1,2])===3:s.C([21,9])===27
    }}
  const result=await schedule(items,{width,limits:cap,signal},host)
  return {result,peak,calls,combined,retained:[...open]}
}
