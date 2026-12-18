// Usage: node scripts/check.mjs [--detail] -- claude plugin test .
import { spawn } from 'node:child_process'
import { createWriteStream, mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createInterface } from 'node:readline'
import { once } from 'node:events'
import { stripVTControlCharacters } from 'node:util'

const args = process.argv.slice(2)
const detail = args[0] === '--detail'
if (detail) args.shift()
if (args.shift() !== '--' || !args.length) {
  console.error('Usage: node scripts/check.mjs [--detail] -- executable [arguments...]')
  process.exit(2)
}

// Each pipe tracks its own key blocks. Never print the invoked command or raw exceptions.
function redactor() {
  let key = false
  return raw => {
    const line = stripVTControlCharacters(raw)
    if (/-----BEGIN .*PRIVATE KEY-----/.test(line)) key = true
    if (key) {
      if (/-----END .*PRIVATE KEY-----/.test(line)) key = false
      return '[REDACTED KEY]'
    }
    return line
      .replace(/\b(authorization|cookie|set-cookie)\s*[:=].*/ig, '$1: [REDACTED]')
      .replace(/((?:password|passwd|token|secret|api[-_]?key|credential)["']?\s*[:=]\s*).*/ig, '$1[REDACTED]')
      .replace(/(https?:\/\/)[^/\s@]+@/ig,'$1[REDACTED]@')
      .replace(/\b(?:bearer\s+\S+|sk-[\w-]{8,}|gh[pousr]_[\w-]{10,}|github_pat_\w+|AKIA[A-Z0-9]{16})/gi, '[REDACTED]')
  }
}

const log = join(mkdtempSync(join(tmpdir(),'lean-tests-')), 'redacted.log')
const output = createWriteStream(log, { flags: 'wx', mode: 0o600 })
await once(output, 'open')
const failures = new Map()
let passed = null, failed = null, contradictory = false
const child = spawn(args[0], args.slice(1), { stdio: ['inherit','pipe','pipe'], windowsHide:true })
const completed = new Promise(resolve => {
  child.once('error', () => resolve([127, null]))
  child.once('close', (code, signal) => resolve([code, signal]))
})

async function collect(stream) {
  const redact = redactor()
  let current
  for await (const raw of createInterface({input:stream, crlfDelay:Infinity})) {
    const line = redact(raw)
    if (!output.write(line+'\n')) await once(output,'drain')
    const text = line.trim()
    if (/^(?:Error:|AssertionError:|Bail out!|fatal:)/i.test(text) && !current) contradictory = true
    const count = /^(?:(\d+) (pass|fail)|(?:ℹ|#) (pass|fail) (\d+))$/.exec(text)
    if (count) {
      const n = Number(count[1] ?? count[4])
      if ((count[2] ?? count[3]) === 'pass') {
        if (passed !== null && passed !== n) contradictory = true
        passed = n
      } else {
        if (failed !== null && failed !== n) contradictory = true
        failed = n
      }
      current = undefined
    }
    if (/^(?:\(pass\)|✔|ok \d+)/.test(text)) current = undefined
    const match = /^(?:\(fail\)|✖|not ok \d+ -|FAIL\b)\s*(.*)/.exec(text)
    if (match) {
      const name = match[1].replace(/\s*[\[(][\d.]+(?:ms|s)[\])]$/, '') || 'unnamed failure'
      if (!failures.has(name)) failures.set(name,{name, occurrences:0, locations:new Set(), detail:[]})
      current = failures.get(name)
      current.occurrences++
    }
    if (current) {
      for (const loc of line.matchAll(/(?:[A-Za-z]:)?[\w./\\-]+\.\w+:\d+(?::\d+)?/g))
        current.locations.add(loc[0])
      if (detail && !match && text && current.detail.length < 6) current.detail.push(text.slice(0,300))
    }
  }
}

const [[exit,signal]] = await Promise.all([completed, collect(child.stdout), collect(child.stderr)])
output.end()
await once(output,'finish')
const status = exit !== 0 || failed > 0 || failures.size ? 'failed'
  : !contradictory && passed > 0 && failed === 0 ? 'passed' : 'unknown'
const shown = [...failures.values()].slice(0,detail ? 25 : 5).map(f=>({
  name:f.name.slice(0,240), occurrences:f.occurrences, locations:[...f.locations].slice(0,detail ? 15 : 3).map(x=>x.slice(-240)),
  ...(detail ? {detail:f.detail} : {})
}))
console.log(JSON.stringify({exit,signal,status,counts:{passed,failed},distinct:failures.size,
  omitted:failures.size-shown.length,failures:shown,log}))
if (signal) process.kill(process.pid,signal)
else process.exitCode = exit
