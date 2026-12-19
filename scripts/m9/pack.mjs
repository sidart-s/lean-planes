// Usage: node scripts/m9/pack.mjs <built-engine> [package-dir]
// Copies a built engine into the package directory and writes manifest.json with its sha256.
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { basename, join } from 'node:path'
import { executable, packageDir } from './index.mjs'

const [src, dir = packageDir()] = process.argv.slice(2)
if (!src) { console.error('usage: pack.mjs <engine> [dir]'); process.exit(2) }
mkdirSync(dir, { recursive: true })
copyFileSync(src, executable({ packageDir: dir }))
const sha256 = createHash('sha256').update(readFileSync(executable({ packageDir: dir }))).digest('hex')
writeFileSync(join(dir, 'manifest.json'), JSON.stringify({ version: 1, file: basename(executable({ packageDir: dir })), sha256, platform: process.platform, arch: process.arch }, null, 2) + '\n')
console.log(dir, sha256)
