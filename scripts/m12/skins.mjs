import {lstatSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {homedir} from 'node:os'
import {join,resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {skinTokens} from '../../hooks/skin.ts'

export function parsePack(raw){
  if(Buffer.byteLength(raw)>16384) throw Error('Pack exceeds 16 KiB')
  const pack=JSON.parse(raw.replace(/^\uFEFF/,''))
  if(pack?.version!==1 || pack.type!=='skin' ||
    Object.keys(pack).sort().join(',')!=='id,skin,type,version' ||
    typeof pack.id!=='string' || !/^[a-z][a-z0-9-]{0,31}$/.test(pack.id) ||
    /^(con|prn|aux|nul|com[0-9]|lpt[0-9])$/.test(pack.id))
    throw Error('Expected a version 1 skin pack with a safe id')
  skinTokens(JSON.stringify(pack.skin))
  return pack
}

function load(file){
  const info=lstatSync(file)
  if(!info.isFile() || info.size>16384) throw Error('Expected a regular file up to 16 KiB')
  return parsePack(new TextDecoder('utf-8',{fatal:true}).decode(readFileSync(file)))
}
export function installPack(file,config){
  const {id,skin}=load(file)
  const target=join(config,'themes')
  for(const dir of [config,target]){
    try{mkdirSync(dir,{mode:0o700})}catch(e){if(e.code!=='EEXIST')throw e}
    if(!lstatSync(dir).isDirectory()) throw Error('Expected an unlinked settings directory')
  }
  const path=join(target,id+'.json')
  writeFileSync(path,JSON.stringify(skin,null,2)+'\n',{flag:'wx',mode:0o600})
  return path
}
if(process.argv[1] && pathToFileURL(process.argv[1]).href===import.meta.url){
  try{
    const [action,file,...extra]=process.argv.slice(2)
    if(!file || extra.length || !['check','install'].includes(action))throw Error('Use check FILE or install FILE')
    if(action==='check')console.log('Valid v1 skin',load(file).id)
    else console.log(installPack(file,resolve(process.env.CLAUDE_CONFIG_DIR||join(homedir(),'.claude'))))
  }catch(e){console.error(e.message);process.exitCode=1}
}
