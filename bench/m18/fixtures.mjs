// Supervisor-authored inputs. Timings are virtual writer durations, not measurements.
const budget=Object.freeze({attempts:1,input:100,output:50,usd:0.1})
function ticket(id,name,parents=[]){
  return Object.freeze({
    id,dependsOn:Object.freeze(parents),
    files:Object.freeze(['src/'+name+'.mjs']),
    outputs:Object.freeze(['generated/'+name+'.json']),
    contracts:Object.freeze(['schemas/'+name+'.json']),
    resources:Object.freeze(['fixture-'+name]),
    budget,verify:Object.freeze(['accept-'+id,'heldout-'+id])
  })
}

export const tickets=Object.freeze([
  ticket('A','subtotal'),
  ticket('B','discount'),
  ticket('C','invoice',['A','B'])
])
export const limits=Object.freeze({attempts:3,input:300,output:150,usd:0.3})
export const durations=Object.freeze({A:40,B:25,C:10})

// Expectations belong to the harness only. Never expose them to a writer.
export const expected=Object.freeze({
  serialMs:75,parallelMs:50,peakWriters:2,
  integrationOrder:Object.freeze(['A','B','C']),
  checks:Object.freeze([...tickets.flatMap(t=>t.verify),'suite'])
})

// Mutate only B's indicated field. Each override serializes the first pair.
export const collisions=Object.freeze([
  {files:['src/subtotal.mjs']},
  {files:['generated/subtotal.json']},
  {outputs:['generated/subtotal.json']},
  {contracts:['schemas/subtotal.json']},
  {resources:['fixture-subtotal']}
])

export const failures=Object.freeze([
  {event:'B fails after A succeeds',retain:['A'],neverDispatch:['C']},
  {event:'cancel while B remains in flight',retain:['A'],neverDispatch:['C']},
  {event:'base moves before integration',retain:['A','B','C'],accept:false},
  {event:'conflict applying B after A',retain:['A','B'],accept:false},
  {event:'heldout-A fails only on integration',retain:['A','B','C'],accept:false},
  {event:'suite fails after affected checks pass',retain:['A','B','C'],accept:false},
  {event:'unknown spend from B',retain:['A'],neverDispatch:['C']},
  {event:'both writers request retry with one remaining allowance',maxRetries:1,accept:false}
])
