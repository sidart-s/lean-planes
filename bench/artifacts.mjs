import { mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

export const local = process.argv.includes('--local')
const base = new URL(local ? './local-m3/' : '../evidence/', import.meta.url)
if (local) mkdirSync(base, { recursive:true })
export const artifact = name => fileURLToPath(new URL('m3-'+name,base))
