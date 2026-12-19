import test from 'node:test'
import assert from 'node:assert/strict'
import { assessVerdict } from '../scripts/verdict.mjs'

const digest='a'.repeat(64)
const file='src/view.js'
const paths={ [file]:'// view\r\n  return value\r\n' }
const cite={path:file,line:2,text:'  return value'}
const verdict={digest,decision:'approve',citations:[cite]}
const input={required:true,digest,paths,verdict}

for(const [label,delta,expected] of [
  ['exact candidate line',{},'approved'],
  ['optional absent',{required:false,verdict:undefined},'not required'],
  ['no policy',{required:undefined},'invalid verdict policy'],
  ['no digest',{digest:''},'invalid review digest'],
  ['missing approval',{verdict:undefined},'missing independent verdict'],
  ['null verdict',{verdict:null},'invalid independent verdict'],
  ['stale',{verdict:{...verdict,digest:'b'.repeat(64)}},'stale independent verdict'],
  ['optional stale',{required:false,verdict:{...verdict,digest:'b'.repeat(64)}},'stale independent verdict'],
  ['reject',{verdict:{...verdict,decision:'reject'}},'independent approval denied'],
  ['false success',{verdict:{...verdict,decision:'success'}},'independent approval denied'],
  ['empty citations',{verdict:{...verdict,citations:[]}},'missing independent citations'],
  ['missing candidate',{paths:undefined},'invalid independent citation'],
  ['changed candidate',{paths:{[file]:'// view\n  return other'}},'invalid independent citation'],
  ...[null,{line:0},{line:1.5},{line:'2'},{line:4},{line:3,text:''},
    {text:'return value'},{text:'  return value\n'},{path:'other'},{path:'constructor'},
    {path:'../escape'},{path:'/absolute'},{path:'src\\view.js'}].map((change,i)=>[
      'bad citation '+i,{verdict:{...verdict,citations:[cite,change && {...cite,...change}]}},
      'invalid independent citation'])
]) test('independent verdict '+label,()=>{
  const result=assessVerdict({...input,...delta})
  assert.equal(result.reason,expected)
  assert.equal(result.ok,expected==='approved'||expected==='not required')
})
