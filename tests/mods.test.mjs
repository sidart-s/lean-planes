import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,readFileSync,writeFileSync,rmSync,symlinkSync,mkdirSync,existsSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {parsePack,installPack} from '../scripts/m12/skins.mjs'
import {skinTokens} from '../hooks/skin.ts'

const example=new URL('../themes/packs/orchid.json',import.meta.url)
const pack=JSON.parse(readFileSync(example))
const raw=JSON.stringify
function fixture(t){
  const home=mkdtempSync(join(tmpdir(),'lp-mod-'))
  t.after(()=>rmSync(home,{recursive:true,force:true}))
  return home
}
test('v1 installs a plain native theme and refuses overwrite',t=>{
  const root=fixture(t)
  const path=installPack(example,root)
  assert.equal(path,join(root,'themes','orchid.json'))
  assert.deepEqual(skinTokens(readFileSync(path,'utf8')),pack.skin.overrides)
  assert.throws(()=>installPack(example,root),/EEXIST/)
})
test('pack is data only and versioned',()=>{
  for(const change of [{version:0},{version:2},{version:'1'},{version:null},{type:'script'},
    {url:'https://invalid.example'},{command:'echo'},{skin:{...pack.skin,hooks:[]}},
    {skin:{...pack.skin,overrides:{...pack.skin.overrides,success:'url(x)'}}}]){
    assert.throws(()=>parsePack(raw({...pack,...change})))
  }
  for(const id of ['../outside','a/b','a\\b','c:x','CON','con','com1','nul','..','/tmp','x.json','a\n','x'.repeat(50)]){
    assert.throws(()=>parsePack(raw({...pack,id})))
  }
  assert.throws(()=>parsePack(' '.repeat(16384)+raw(pack)))
})
test('rejects links, directories and invalid input before writing',t=>{
  const root=fixture(t)
  const bad=join(root,'bad.json')
  writeFileSync(bad,raw({...pack,id:'../bad'}))
  assert.throws(()=>installPack(bad,root))
  assert.equal(existsSync(join(root,'themes')),false)
  const other=join(root,'other')
  mkdirSync(other)
  symlinkSync(other,join(root,'themes'),'junction')
  assert.throws(()=>installPack(example,root))
  assert.equal(existsSync(join(other,'orchid.json')),false)
  assert.throws(()=>installPack(other,root))
})
