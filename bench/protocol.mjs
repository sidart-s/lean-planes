import { createHash } from 'node:crypto'

export const sha = text => createHash('sha256').update(text).digest('hex')
export const request = c => 'Repair lib.ts. Edit only lib.ts. No extra files or dependencies. Tests are external and run after you finish. Give a short summary. ' + c.request

export function needsRepeat(a, b) {
  const ratio = (x,y) => Math.max(x,y) / Math.min(x,y)
  return a.outcome !== b.outcome || !!a.toolErrors || !!b.toolErrors ||
    ratio(a.elapsedMs,b.elapsedMs) >= 2 || ratio(a.usd,b.usd) >= 1.5
}

export function summarize(rows) {
  const successes = new Set(rows.filter(r => r.outcome==='pass').map(r=>r.id)).size
  const covered = rows.filter(r => Number.isFinite(r.usd) && r.usd >= 0).length
  const cost = covered === rows.length ? rows.reduce((total,r)=>total+r.usd,0) : null
  const perPass = successes && cost !== null ? cost/successes : null
  return { successes, covered, cost, perPass }
}
