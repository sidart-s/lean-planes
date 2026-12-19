// Controller-owned policy. File names can escalate risk, never authorize an action.
const sensitive = /(?:^|\/)(?:\.|scripts?\/|hooks?\/|infra\/|package\.json$|docker|makefile)|auth|secret|credential|permission|security|token|password|private|\.pem$|\.key$|access[-_]?control|migrat|schema|deploy|publish|release|billing|payment|policy|lockfile|\.lock$|-lock\.|\.sql$/i;
const recognized = /(?:^README\.md$|^(?:src|lib|tests?|docs)\/.+\.(?:[cm]?[jt]sx?|py|rs|md|txt|css)$)/;
const valid = path => typeof path === 'string' && path.split('/').every(
  part => /^[a-zA-Z0-9_.-]+$/.test(part) && !part.endsWith('.')
);

export function classifyRisk({ planned, changed, allowed, risk } = {}) {
  const critical = new Set();
  const unknown = new Set();
  if (risk === 'high') critical.add('high-risk');
  else if (risk !== 'low' && risk !== 'medium') unknown.add('unknown-risk');

  function paths(values, label) {
    const result = new Set();
    if (!Array.isArray(values) || !values.length) unknown.add('missing-' + label);
    else for (const path of values) {
      if (valid(path)) result.add(path);
      else unknown.add('invalid-' + label);
    }
    return result;
  }

  const scope = paths(allowed, 'scope');
  const plan = paths(planned, 'plan');
  const diff = paths(changed, 'diff');
  for (const path of new Set([...plan, ...diff])) {
    if (sensitive.test(path)) critical.add('sensitive-path');
    if (!recognized.test(path)) unknown.add('unknown-path');
    if (scope.size && !scope.has(path)) critical.add('outside-scope');
    if (plan.size && !plan.has(path)) critical.add('undeclared-change');
  }
  if (critical.size) return { level: 'critical', reasons: [...critical, ...unknown] };
  if (unknown.size) return { level: 'unknown', reasons: [...unknown] };
  if (risk === 'medium') return { level: 'review', reasons: ['medium-risk'] };
  return { level: 'routine', reasons: [] };
}
