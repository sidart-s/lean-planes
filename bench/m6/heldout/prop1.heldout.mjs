// Property tests for T-001: seeded, deterministic, no dependencies.
import test from 'node:test'
import assert from 'node:assert/strict'
import { pathToFileURL } from 'node:url'
import { join } from 'node:path'
const { createBudget, add, total } = await import(pathToFileURL(join(process.env.LEAN_WORKTREE, 'src', 'budget.mjs')).href)

function rng(seed) { let s = seed >>> 0; return () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 2 ** 32 }
const lists = (n, seed) => { const r = rng(seed); return Array.from({ length: n }, () => Array.from({ length: Math.floor(r() * 20) }, () => 1 + Math.floor(r() * 10000))) }
const build = xs => { const b = createBudget('p', 1e9); xs.forEach(x => add(b, x)); return b }
const sum = xs => xs.reduce((a, x) => a + x, 0)

test('total equals the arithmetic sum', () => { for (const xs of lists(200, 1)) assert.equal(total(build(xs)), sum(xs), JSON.stringify(xs)) })
test('total ignores entry order', () => { for (const xs of lists(200, 2)) assert.equal(total(build([...xs].reverse())), total(build(xs))) })
test('splitting a list never changes the combined total', () => {
  for (const xs of lists(200, 3)) { const k = Math.floor(xs.length / 2); assert.equal(total(build(xs.slice(0, k))) + total(build(xs.slice(k))), total(build(xs))) }
})
