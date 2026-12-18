// Property tests for T-002.
import test from 'node:test'
import assert from 'node:assert/strict'
import { pathToFileURL } from 'node:url'
import { join } from 'node:path'
const { createBudget, add, total, exceeded } = await import(pathToFileURL(join(process.env.LEAN_WORKTREE, 'src', 'budget.mjs')).href)

function rng(seed) { let s = seed >>> 0; return () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 2 ** 32 }
const r = rng(7)
const cases = Array.from({ length: 300 }, () => ({ limit: 1 + Math.floor(r() * 5000), xs: Array.from({ length: Math.floor(r() * 12) }, () => 1 + Math.floor(r() * 2000)) }))

test('exceeded is exactly total > limit', () => {
  for (const { limit, xs } of cases) { const b = createBudget('p', limit); xs.forEach(x => add(b, x)); assert.equal(exceeded(b), total(b) > limit, JSON.stringify({ limit, xs })) }
})
test('once exceeded, adding more entries never un-exceeds', () => {
  for (const { limit, xs } of cases) {
    const b = createBudget('p', limit); let seen = false
    for (const x of xs) { add(b, x); if (seen) assert.equal(exceeded(b), true); seen = seen || exceeded(b) }
  }
})
