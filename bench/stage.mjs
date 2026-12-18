import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { git, root } from './verify.mjs'

const pin = '26081c4'
export function stage(dir, arm) {
  for (const name of git('ls-tree','-r','--name-only',pin,'--','.claude-plugin/plugin.json','hooks','types','agents','skills','scripts').trim().split('\n')) {
    const path = join(dir,name)
    mkdirSync(dirname(path),{recursive:true})
    let contents = arm==='compact' && /^hooks\/(lib.ts|register.tsx)$/.test(name)
      ? readFileSync(join(root,name),'utf8').replaceAll('\r\n','\n') : git('show',pin+':'+name)
    if (name==='hooks/register.tsx') {
      const phase = ['P1-baseline','P2-advisor','P3-explorers','P4-executors'][arm==='compact'?0:Number(arm[1])-1]
      if (arm==='compact') {
        if (!contents.includes('opt.compactRules)')) throw Error('Missing compact policy')
        contents = contents.replace('opt.compactRules)', 'true)')
      }
      contents = contents.replace("await $.store.get('phase')",JSON.stringify(phase))
        .replace('await $.store.set(`run:${run.id}`, next)','// Isolated benchmark, no writes to production run history.')
    }
    writeFileSync(path,contents)
  }
}
