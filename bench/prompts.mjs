import { cases } from './cases.mjs'

export const policy = [
  'Stay in scope and respect permissions. Never disclose, copy or log secrets.',
  'One writer. Re-read changed files before acting. If a command fails twice, change approach.',
  'Give evidence for each acceptance check. Report commands, results and anything unverified.',
  'Work only in lib.ts. No extra files or dependencies. External checks run after your response.',
].join('\n')

const guidance = {
  bug: 'Bug fixes: identify a minimal reproducer and root cause. Make the smallest compatible fix. Describe the failing case and expected behavior after the change.',
  feature: 'Features: preserve existing exports and behavior. Implement the requested API in one slice. Describe normal and boundary cases with their expected results.',
  review: 'Reviews: remain read-only. Prioritize behavioral defects. Cite file:line, the trigger, impact and a minimal correction. Distinguish observed evidence from inference.',
}

export function template(kind, request, full=false) {
  if (!Object.hasOwn(guidance,kind)) throw Error('Unknown task kind')
  const instructions = full ? Object.values(guidance) : [guidance[kind]]
  return [policy,...instructions,'Task type: '+kind,request].join('\n')
}

export const feature = {
  id:'remaining',parent:'3f65d41',
  request:'Add an exported function remainingBudget(limit: number, used: number): number. For nonnegative token counts return the unused tokens, never below zero.',
  check:'return typeof remainingBudget==="function" && remainingBudget(90,15)===75 && remainingBudget(8,8)===0 && remainingBudget(3,13)===0 && remainingBudget(0,0)===0 && bigRead(100,100)===false'
}
export const review = {...cases.find(c=>c.id==='swarm'),
  request:'Review finishSwarm for a defect assigning completion to concurrent agents of one type. Give one finding with lib.ts:line, actual and expected order, and the correction. Do not edit.'}

export function acceptsReview(answer, input) {
  const line=input.split('\n').findIndex(x=>x.includes('b[1].at - a[1].at'))+1
  return line>0 && new RegExp('lib\\.ts:'+line+'\\b').test(answer) &&
    /newest|most recent|latest|descending/i.test(answer) &&
    /oldest|earliest/i.test(answer) && /ascending|a\[1\]\.at\s*-\s*b\[1\]\.at|reverse|swap/i.test(answer)
}

export const tasks = {bug:cases.find(c=>c.id==='dashboard'),feature,review}
