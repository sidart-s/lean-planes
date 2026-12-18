// The model sees only request and source. Checks run after the session exits.
export const cases = [{
  id: 'phase', parent: 'bab8beb', reference: 'ec119d5',
  request: 'Fix reportText so grades for the same branch in different experiments stay independent, even if reordered. Runs and grades have repoId, taskId, experimentId and attemptId. Match all four. Preserve unique legacy branch grades.',
  check: `
    const a = run('one'), b = run('two', 'P2-advisor')
    const grades = [grade(a,false), grade(b,true)]
    return [grades, [...grades].reverse()].every(gs =>
      row([a,b], gs, a.phase)[3] === '0' && row([a,b], gs, b.phase)[3] === '1') &&
      row([a], [{...grade(a,true), taskId:'other'}])[3] === '0' && legacy()
  `
}, {
  id: 'repos', parent: 'bab8beb', reference: 'ec119d5',
  request: 'In reportText, count branches separately for different repositories. Match each grade using repoId, taskId, experimentId and attemptId. Retain unique legacy matches.',
  check: `
    const a=run('a'), b=run('b',a.phase,'/other')
    const gs=[grade(a,true),grade(b,false)]
    return [gs,[...gs].reverse()].every(g=>row([a,b],g).slice(2,4).join()==='2,1') && legacy()
  `
}, {
  id: 'ambiguous', parent: 'bab8beb', reference: 'ec119d5',
  request: 'For legacy reports a branch grade without repo or phase must not verify multiple candidate sessions. Exclude ambiguous matches from passed tasks and keep unique ones.',
  check: `
    const a={...emptyRun(),branch:'hotfix',steps:1,id:'a'}, b={...a,id:'b',phase:'P3-explorers'}
    const gs=[{branch:a.branch,pass:true}]
    return row([a,b],gs)[3]==='0' && row([a,b],gs,b.phase)[3]==='0' && legacy()
  `
}, {
  id: 'retry', parent: 'bab8beb', reference: 'ec119d5',
  request: 'In reportText group retries by repository, task and experiment IDs across renamed branches. Grades include the same IDs plus attemptId. A task with any passing attempt counts once. Include every attempt cost.',
  check: `
    const a=run('a'), b={...run('b'),branch:'new'}
    for(const r of [a,b]) r.models={'claude-sonnet-5-5':{...emptyBucket(),requests:1,input:1e6}}
    const cells=row([a,b],[grade(a,true),grade(b,false)])
    return cells[2]==='1' && cells[3]==='1' && cells[5]==='$4.00' && cells[7]==='$4.00'
  `
}, {
  id: 'merge', parent: 'bab8beb', reference: 'ec119d5',
  request: 'Give reportText a fourth argument for current repository ID. Merged branches only refer to this repo. Do not credit matching branch names in other repositories. Runs include repoId.',
  check: `
    const a=run('a'), b=run('b',a.phase,'/other'), set=new Set([a.branch])
    return row([b],[],a.phase,set)[4]==='0' && row([a],[],a.phase,set)[4]==='1'
  `
}, {
  id: 'cache', parent: 'ec119d5', reference: 'ccabff3',
  request: 'Correct Claude Sonnet and Opus 5.5 cache reads to 5% of uncached input price. Preserve both write rates and Haiku rates.',
  check: `
    const b={...emptyBucket(),cacheRead:1e6}
    return bucketCost('claude-opus-5-5',b)===0.2 && bucketCost('claude-sonnet-5-5',b)===0.1 &&
      bucketCost('claude-haiku-5-5',b)===0.01 && bucketCost('claude-sonnet-5-5',{...b,cacheWrite5m:1e6,cacheWrite1h:1e6})===6.6
  `
}, {
  id: 'unknown', parent: 'ec119d5', reference: 'ccabff3',
  request: 'Return null from bucketCost for unknown models, including unsupported versions of familiar families. Only exact Claude 5.5 Sonnet, Opus, Haiku and Haiku >100k keys have prices. Preserve measured zero.',
  check: `
    const b={...emptyBucket(),input:1e6}
    return ['claude-sonnet-4-6','other','opus'].every(k=>bucketCost(k,b)===null) &&
      bucketCost('claude-haiku-5-5>100k',b)===0.5 && bucketCost('claude-sonnet-5-5',emptyBucket())===0
  `
}, {
  id: 'evidence', parent: '3f65d41', reference: '87d1a33',
  seed: ['if (bad.length === findings.length)', 'if (bad.length > findings.length)'],
  request: 'Fix gateFindings to reject a report with no supported bullet findings. Preserve supported bullets in mixed reports.',
  check: `
    const mixed=gateFindings('- x.ts:1 ok\\n- guess')
    return gateFindings('- guess\\n- another').text.includes('Report rejected') &&
      mixed.dropped===1 && mixed.text.includes('x.ts:1') && !mixed.text.includes('guess')
  `
}, {
  id: 'dashboard', parent: '3f65d41', reference: '87d1a33',
  seed: ['.slice(-40)', '.slice(0,40)'],
  request: 'Fix pushLog to retain the latest 40 entries in order without changing the input array.',
  check: `
    const xs=Array.from({length:40},(_,at)=>({at})), ys=pushLog(xs,{at:40})
    return xs.length===40 && xs[0].at===0 && ys.length===40 && ys.every((x,i)=>x.at===i+1)
  `
}, {
  id: 'swarm', parent: '3f65d41', reference: '87d1a33',
  seed: ['a[1].at - b[1].at','b[1].at - a[1].at'],
  request: 'Correct finishSwarm to finish the oldest running agent of the requested type, skipping already finished agents. Preserve failure status.',
  check: `
    const make=at=>({type:'search',status:'running',at})
    const s={a:make(9),b:make(4),c:{...make(1),status:'done'},d:{...make(0),type:'other'}}
    const f=finishSwarm(s,'search','failed',10)
    return f.id==='b' && f.agent.status==='failed' && s.b.status==='running'
  `
}]
