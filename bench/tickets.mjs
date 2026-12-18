import { cases } from './cases.mjs'

const definitions=[
  ['dashboard','small','low','Log capacity eviction keeps the wrong end','Appending may mutate the caller array'],
  ['swarm','small','low','Candidate ordering is inverted','Finished agents may be eligible for selection'],
  ['cache','small','low','Read multipliers differ by model','The long-context tier may share an incorrect multiplier'],
  ['repos','broad','high','Task identity ignores repository roots','Conflicting branches may also collapse distinct denominators']
]

export const tickets=definitions.map(([id,scope,risk,hypothesis,retry],i)=>{
  const c=cases.find(item=>item.id===id)
  // Exercise configuration-driven review on the pricing task even though the ticket says low.
  const protectedPaths=id==='cache'?['lib.ts']:[]
  const text=[
    '# T-00'+(i+1)+': '+c.request,
    'Scope: '+scope, 'Risk: '+risk, 'Hypothesis: '+hypothesis,
    'Files likely touched: lib.ts',
    'Done when:',
    '- Only lib.ts is changed, without extra dependencies. The independent check runs after editing.'
  ].join('\n')
  return {c,text,protectedPaths,retry}
})
