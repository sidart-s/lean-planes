// Held-out scenarios for T-001. Lives outside the writer's working tree; the grader pins its hash.
import test from 'node:test'
import assert from 'node:assert/strict'
import { pathToFileURL } from 'node:url'
import { join } from 'node:path'
const { createBudget, add, total } = await import(pathToFileURL(join(process.env.LEAN_WORKTREE, 'src', 'budget.mjs')).href)

test('an empty budget totals zero', () => assert.equal(total(createBudget('a', 10)), 0))
test('independent budgets never share entries', () => {
  const a = createBudget('a', 100), b = createBudget('b', 100)
  add(a, 40)
  assert.equal(total(b), 0)
  assert.equal(total(a), 40)
})
test('repeated equal entries all count', () => {
  const b = createBudget('a', 1000)
  add(b, 100); add(b, 100); add(b, 100)
  assert.equal(total(b), 300)
})
test('a rejected entry changes nothing', () => {
  const b = createBudget('a', 1000)
  add(b, 5)
  assert.throws(() => add(b, 0.5), TypeError)
  assert.equal(total(b), 5)
})
