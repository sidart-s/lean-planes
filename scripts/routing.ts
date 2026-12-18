export type Policy = 'fixed' | 'adaptive'
export type Role = 'writer' | 'explorer' | 'reviewer'
export type Route = { steps: (Role | 'human')[], reason: string }
export type Classification = { scope?: string, risk?: string, files?: string[] }

export function safePath(path: string): boolean {
  return typeof path === 'string' && path.length > 0 && !/[:\x00-\x1f*?<>|]/.test(path) &&
    path.split(/[\\/]/).every(part=>!!part && !/[. ]$/.test(part) && part.trim()===part)
}

const sensitive = ['auth','security','permissions','billing','payments','migrations','credentials','secrets','crypto','deploy','workflows']
function flagged(paths: string[], configured: string[]) {
  return paths.some(path=>{
    const name=path.replaceAll('\\','/').toLowerCase()
    return [...sensitive,...configured].some(key=>name.includes(key.replaceAll('\\','/').toLowerCase()))
  })
}

/** Configuration adds protected path fragments. It cannot remove built-in protection. */
export function route(ticket: Classification, policy: Policy, protectedPaths: string[]=[]): Route {
  const {files,scope,risk}=ticket
  if (!['fixed','adaptive'].includes(policy) || !files?.length || !Array.isArray(files) ||
      !files.every(safePath) || !['small','broad'].includes(scope??'') || !['low','high'].includes(risk??''))
    return {steps:['human'],reason:'Confirm scope, risk and repository-relative files before execution.'}
  const mandatory=risk==='high' || flagged(files,protectedPaths)
  const broad=scope==='broad' || files.length>3
  const steps:Role[]=['writer']
  if (policy==='fixed' || broad) steps.unshift('explorer')
  if (policy==='fixed' || broad || mandatory) steps.push('reviewer')
  const reason=[policy, broad?'broad scope':'small scope', mandatory?'mandatory high-risk review':'low risk']
  return {steps,reason:reason.join(', ')}
}

export function reviewRequired(plan: Route, changed: string[], protectedPaths: string[]=[]): boolean {
  return plan.steps.includes('reviewer') || changed.some(path=>!safePath(path)) || flagged(changed,protectedPaths)
}
