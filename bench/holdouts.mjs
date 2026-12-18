// Offline checks are never sent to the writer, explorer, reviewer or retry prompt.
export const holdouts = {
  dashboard: `
    const old=Object.freeze(Array.from({length:45},(_,i)=>i))
    const kept=pushLog(old,45)
    return pushLog([],9).join()==='9' && kept.length===40 && kept[0]===6 && kept.at(-1)===45
  `,
  cache: `
    const b={...emptyBucket(),input:1e6,cacheRead:1e6,output:1e6}
    return bucketCost('claude-opus-5-5',b)===24.2 && bucketCost('claude-sonnet-5-5',b)===12.1
      && Math.abs(bucketCost('claude-haiku-5-5>100k',b)-3.05)<1e-9
  `,
  swarm: `
    const agent=at=>({type:'scan',status:'running',at})
    const group={later:agent(10),first:agent(2)}
    const chosen=finishSwarm(group,'scan','completed',50)
    return chosen.id==='first' && chosen.agent.status==='done' && chosen.agent.at===50 &&
      finishSwarm(group,'missing','completed',52)===undefined
  `,
  repos: `
    const a=run('first'), b=run('other',a.phase,'/second')
    const invalid={...grade(a,true),repoId:'/second'}
    return row([a,b],[invalid])[3]==='0' &&
      row([a,b],[grade(a,true),grade(b,true)]).slice(2,4).join()==='2,2'
  `
}
