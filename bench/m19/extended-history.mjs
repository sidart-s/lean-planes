import {cases} from '../cases.mjs'
import {verify,source} from '../verify.mjs'
import {replay} from '../history.mjs'
import assert from 'node:assert/strict'
const tip='77939969bd591c214b259314e59ceea3d07ac94e'
const checks=cases.map(c=>{
  const before=verify(c,source(c)),after=verify(c,source(c,c.reference))
  assert.deepEqual([before,after],['fail','pass'],c.id)
  return {id:c.id,parent:c.parent,reference:c.reference,seeded:!!c.seed,before,after}
})
const totals=replay([tip+'^',tip],['bench/routing.test.mjs','tests/automatic.test.mjs','tests/route-release.test.mjs'],
  ['--test-name-pattern=^(missing cost or missing cache|reject unsafe receipt|reject overflow in either)'],3)
console.log(JSON.stringify({checks,totals},null,2))
