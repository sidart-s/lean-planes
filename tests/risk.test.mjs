import test from 'node:test';
import assert from 'node:assert/strict';
import { classifyRisk } from '../scripts/risk.mjs';

const base = { planned: ['src/view.js'], changed: ['src/view.js'], allowed: ['src/view.js'], risk: 'low' };
for (const [name, overrides, expected] of [
  ['ordinary edit', {}, 'routine'],
  ['complex edit', { risk: 'medium' }, 'review'],
  ['high risk', { risk: 'high' }, 'critical'],
  ['undeclared edit', { changed: ['src/extra.js'] }, 'critical'],
  ['outside trusted scope', { allowed: ['src/extra.js'] }, 'critical'],
  ['workflow edit', { changed: ['.github/workflows/build.yml'] }, 'critical'],
  ['planned sensitive path', { planned: [...base.planned, 'src/AuthToken.ts'], allowed: [...base.allowed, 'src/AuthToken.ts'] }, 'critical'],
  ['incomplete diff', { changed: [] }, 'unknown'],
  ['unrecognized risk', { risk: 'safe' }, 'unknown'],
  ['malformed paths', { planned: ['../view.js'] }, 'unknown'],
  ['unsupported file', { planned: ['blob.dat'], allowed: ['blob.dat'], changed: ['blob.dat'] }, 'unknown'],
  ['critical beats uncertainty', { risk: null, changed: ['.env'] }, 'critical'],
]) {
  test('risk: ' + name, () => {
    const result = classifyRisk({ ...base, ...overrides });
    assert.equal(result.level, expected);
    assert.equal(result.reasons.length === 0, expected === 'routine');
  });
}
