import assert from 'node:assert/strict'
import { encode, decode } from '@toon-format/toon'
import { writeFileSync } from 'node:fs'
import { fixtures, plain } from './fixtures.mjs'

const lines=['# M4 input fixtures','',
  'UTF-8 bytes after projection. JSON and TOON round-trip through their respective decoders. Plain summaries are for reading only. These counts do not measure model tokens.',
  '', '| Fixture | Minified JSON | TOON | Plain summary |','|---|---:|---:|---:|']
for(const {id,data} of fixtures) {
  const json=JSON.stringify(data), toon=encode(data)
  assert.deepStrictEqual(JSON.parse(json),data)
  assert.deepStrictEqual(decode(toon,{strict:true}),data)
  lines.push('| '+[id,...[json,toon,plain(data)].map(s=>Buffer.byteLength(s))].join(' | ')+' |')
}
writeFileSync(new URL('../../evidence/m4-sizes.md',import.meta.url),lines.join('\n')+'\n')
