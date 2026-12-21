import {test} from 'node:test'
import assert from 'node:assert/strict'
import {diagnostic} from './recovery.mjs'
test('pytest short trace retains exception contracts without test bodies or file paths',()=>{
 const out=diagnostic("tests/demo.py:7: in test_x\n    assert secret\nE   AssertionError: Regex pattern did not match.\nE    Regex: 'invalid value'\nE    Input: 'bad'\nFAILED tests/demo.py::test_x")
 assert.match(out,/invalid value/)
 assert.match(out,/Input: 'bad'/)
 assert.doesNotMatch(out,/secret|demo.py/)
})
test('line diagnostics keep mock and exception failures',()=>{
 assert.match(diagnostic('/task/test.py:2: AssertionError: expected call missing'),/expected call missing/)
})
test('expected patterns and pytest diagnostics stay bounded',()=>{
 const out=diagnostic('    with pytest.raises(ValueError, match="bad text"):\nE   Failed: DID NOT RAISE\n'+'E   very long error\n'.repeat(500))
 assert.match(out,/bad text/)
 assert.ok(out.length<=1600)
 assert.equal(out.split('very long error').length,2)
})
