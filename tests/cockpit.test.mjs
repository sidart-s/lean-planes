import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const skins = ['midnight', 'stealth', 'blueprint', 'amber', 'glacier', 'aviation']
const script = fileURLToPath(new URL('../scripts/statusline.mjs', import.meta.url))
function run(input, skin = 'midnight', color = false) {
  const result = spawnSync(process.execPath, [script, skin], {
    input, encoding: 'utf8', env: { ...process.env, NO_COLOR: color ? '' : '1' }
  })
  assert.equal(result.status, 0, result.stderr)
  return result.stdout.trimEnd()
}

test('six native palettes share tokens and drive the status accent', () => {
  for (const skin of skins) {
    const theme = JSON.parse(readFileSync(new URL('../themes/lean-' + skin + '.json', import.meta.url)))
    assert.equal(theme.base, skin === 'glacier' ? 'light' : 'dark')
    for (const key of ['claude','planMode','success','error','userMessageBackground'])
      assert.match(theme.overrides[key], /^#[a-f0-9]{6}$/i)
    const rgb = theme.overrides.claude.slice(1).match(/../g).map(x => parseInt(x,16))
    assert.ok(run('{}', skin, true).includes('38;2;' + rgb.join(';') + 'm'))
  }
})

test('plain output preserves zero and rounds estimated cost', () => {
  assert.equal(run(JSON.stringify({model:{display_name:'Sonnet'}, context_window:{used_percentage:0},
    cost:{total_cost_usd:1.236}})), 'LP | Sonnet | ctx [----------] 0% | ~$1.24')
})
test('unavailable values stay unknown and untrusted model text cannot inject controls', () => {
  assert.equal(run(JSON.stringify({model:{display_name:'x\n\u001b[2J'},context_window:{used_percentage:null},
    cost:{total_cost_usd:-1}}), '../../oops'), 'LP | ctx -- | cost --')
  assert.equal(run('{'), '')
})

test('custom skin validates and renders, invalid packs fall back to plain text', t => {
  const dir = mkdtempSync(join(tmpdir(), 'lean skin '))
  const file = join(dir, 'custom.json')
  t.after(() => { unlinkSync(file); rmdirSync(dir) })
  const theme = JSON.parse(readFileSync(new URL('../themes/lean-midnight.json', import.meta.url)))
  theme.overrides.claude = '#123456'
  function check(pack, expected) {
    writeFileSync(file, JSON.stringify(pack))
    const result = spawnSync(process.execPath, [script, '--check', file], {input:'{}'})
    assert.equal(result.status, expected)
    const line = spawnSync(process.execPath, [script, '--skin', file], {input:'{}', encoding:'utf8', env:{...process.env, NO_COLOR:''}})
    assert.equal(line.status, 0)
    if (expected) assert.equal(line.stdout.trim(), 'LP | ctx -- | cost --')
    else assert.ok(line.stdout.includes('38;2;18;52;86m'))
  }
  check(theme, 0)
  check({...theme, command:'unsafe'}, 1)
  check({...theme, name:'bad\nname'}, 1)
  check({...theme, base:'unknown'}, 1)
  check({...theme, overrides:{claude:'#123456'}}, 1)
  check({...theme, overrides:{...theme.overrides, error:'red'}}, 1)
})
import { mkdtempSync, writeFileSync, unlinkSync, rmdirSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'

test('narrow terminal keeps context and cost within 24 columns',()=>{
  const r=spawnSync(process.execPath,[script,'aviation'],{input:JSON.stringify({model:{display_name:'Sonnet'},context_window:{used_percentage:85},cost:{total_cost_usd:1.25}}),encoding:'utf8',env:{...process.env,COLUMNS:'24',NO_COLOR:'1'}})
  assert.equal(r.stdout.trim(),'LP | 85% | ~$1.25')
})

import {paneColors} from '../hooks/skin.ts'
test('the pane uses the six skin palettes and rejects terminal controls',()=>{
  for (const skin of skins) {
    const raw=readFileSync(new URL('../themes/lean-'+skin+'.json', import.meta.url),'utf8')
    const colors=paneColors(raw)
    assert.equal(colors.opus,JSON.parse(raw).overrides.planMode)
    assert.equal(colors.sonnet,JSON.parse(raw).overrides.claude)
    assert.equal(colors.rules,JSON.parse(raw).overrides.success)
    assert.deepEqual(paneColors(raw.replace(colors.opus,'bad')),paneColors(''))
  }
})
