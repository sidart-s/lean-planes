// Held-out scenarios for T-002.
import test from 'node:test'
import assert from 'node:assert/strict'
import { pathToFileURL } from 'node:url'
import { join } from 'node:path'
const { createBudget, add, total, exceeded } = await import(pathToFileURL(join(process.env.LEAN_WORKTREE, 'src', 'budget.mjs')).href)

test('exactly at any limit is not exceeded, one cent more is', () => {
  for (const limit of [1, 7, 250, 99999]) {
    const b = createBudget('a', limit)
    add(b, limit)
    assert.equal(exceeded(b), false, 'limit ' + limit)
    add(b, 1)
    assert.equal(exceeded(b), true, 'limit ' + limit)
  }
})
test('an empty budget is never exceeded', () => assert.equal(exceeded(createBudget('a', 1)), false))
test('a negative entry throws and leaves the total alone', () => {
  const b = createBudget('a', 100)
  add(b, 10)
  assert.throws(() => add(b, -5), RangeError)
  assert.equal(total(b), 10)
})
test('earlier behavior still holds: repeated equal entries count', () => {
  const b = createBudget('a', 1000)
  add(b, 100); add(b, 100)
  assert.equal(total(b), 200)
})
