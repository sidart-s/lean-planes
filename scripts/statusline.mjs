import {skinTokens} from '../hooks/skin.ts'
import { readFileSync, lstatSync } from 'node:fs'
import { isAbsolute } from 'node:path'

function palette(file) {
  if (typeof file === 'string' && (!isAbsolute(file) || !file.endsWith('.json')))
    throw Error('Expected an absolute .json path')
  const stat = lstatSync(file)
  if (!stat.isFile() || stat.size > 16384) throw Error('Expected a regular file up to 16 KiB')
  return skinTokens(readFileSync(file, 'utf8'))
}

function render(data, skin) {
  const name = data?.model?.display_name
  const pct = data?.context_window?.used_percentage
  const usd = data?.cost?.total_cost_usd
  const fields = ['LP']
  if (typeof name === 'string' && /^[ -~]{1,32}$/.test(name)) fields.push(name)
  if (Number.isFinite(pct) && pct >= 0 && pct <= 100) {
    const filled = Math.floor(pct / 10)
    fields.push('ctx [' + '#'.repeat(filled) + '-'.repeat(10 - filled) + '] ' + Math.round(pct) + '%')
  } else fields.push('ctx --')
  fields.push(Number.isFinite(usd) && usd >= 0 ? '~$' + usd.toFixed(2) : 'cost --')

  const width = Number(process.env.COLUMNS) || process.stdout.columns
  if (width > 0 && fields.join(' | ').length > width) {
    const context = fields.at(-2).split(' ').at(-1)
    fields.splice(1, fields.length - 2, context)
    if (fields.join(' | ').length > width) return fields.join(' ').slice(0, width)
  }
  if (!process.env.NO_COLOR) {
    try {
      if (skin !== '--skin' && !/^[a-z]{1,24}$/.test(skin)) throw Error('Invalid slug')
      const file = skin === '--skin' ? process.argv[3] : new URL('../themes/lean-' + skin + '.json', import.meta.url)
      const { claude, planMode } = palette(file)
      for (const [index, hex] of [[0, claude], [fields.length - 2, planMode]]) {
        const rgb = hex.slice(1).match(/../g).map(pair => parseInt(pair, 16))
        fields[index] = '\x1b[38;2;' + rgb.join(';') + 'm' + fields[index] + '\x1b[0m'
      }
    } catch {
      // A missing palette should leave the metrics readable.
    }
  }
  return fields.join(' | ')
}

if (process.argv[2] === '--check') {
  try {
    palette(process.argv[3])
    console.log('Valid Lean skin')
  } catch (error) {
    console.error(error instanceof SyntaxError ? 'Invalid JSON' : error.code ?? error.message)
    process.exitCode = 1
  }
  process.exit()
}

let data
try {
  data = JSON.parse(readFileSync(0, 'utf8'))
} catch {
  // Claude may close the pipe during refresh.
  process.exit(0)
}
console.log(render(data, process.argv[2] ?? 'midnight'))
