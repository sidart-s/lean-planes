import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {imageDigest} from '../scripts/m12/image.mjs'

function fixture(signed) {
  const b=Buffer.alloc(signed ? 536 : 512)
  b.write('MZ')
  b.writeUInt32LE(128,60)
  b.write('PE',128)
  b.writeUInt16LE(0x8664,132)
  b.writeUInt16LE(240,148)
  b.writeUInt16LE(0x20b,152)
  b.writeUInt32LE(16,260)
  if(signed){
    b.writeUInt32LE(123,216)
    b.writeUInt32LE(512,296)
    b.writeUInt32LE(24,300)
    b.writeUInt32LE(24,512)
    b.writeUInt16LE(0x200,516)
    b.writeUInt16LE(2,518)
  }
  return b
}

test('delivery binds the signed x64 image to the unsigned build',()=>{
  const digest=imageDigest(fixture(false),'unsigned')
  assert.equal(imageDigest(fixture(true),'signed'),digest)
  const changed=fixture(true)
  changed[450]=1
  assert.notEqual(imageDigest(changed,'signed'),digest)
})

test('reject wrong machine, mode, bad certificate ranges and trailing data',()=>{
  assert.throws(()=>imageDigest(fixture(false),'signed'))
  assert.throws(()=>imageDigest(fixture(true),'unsigned'))
  for (const offset of [0,60,128,132,148,152,260,296,300,512,516,518]){
    const b=fixture(true)
    b[offset]^=255
    assert.throws(()=>imageDigest(b,'signed'),String(offset))
  }
  assert.throws(()=>imageDigest(Buffer.concat([fixture(true),Buffer.alloc(8)]),'signed'))
})

test('manual build and protected signing only, pinned actions and no release rights',()=>{
  const wf=readFileSync(new URL('../.github/workflows/windows-native.yml',import.meta.url),'utf8').replaceAll('\r\n','\n')
  assert.match(wf,/on:\s*\n  workflow_dispatch:/)
  assert.match(wf,/default: false/)
  assert.doesNotMatch(wf,/^\s*(push|pull_request|pull_request_target|release|schedule|workflow_run):|:\s*write\b|gh release|git push/m)
  for(const [,ref] of wf.matchAll(/uses:\s+(\S+)/g)) assert.match(ref,/@[a-f0-9]{40}$/)
  const [build,sign]=wf.split('\n  sign:\n')
  assert.doesNotMatch(build,/secrets\.|submit-signing-request/)
  assert.match(sign,/environment: signpath-production/)
  assert.match(sign,/inputs.sign && github.ref_protected/)
  assert.match(sign,/github\.event\.repository\.default_branch/)
  assert.match(sign,/github-artifact-id:.*needs\.build\.outputs\.artifact_id/)
  assert.equal((wf.match(/secrets\.SIGNPATH_API_TOKEN/g)??[]).length,1)
  assert.ok(sign.indexOf('verify-windows.ps1')>sign.indexOf('submit-signing-request'))
  assert.ok(sign.indexOf('actions/upload-artifact')>sign.indexOf('verify-windows.ps1'))
})

import {spawnSync} from 'node:child_process'
import {mkdtempSync,writeFileSync,existsSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'

test('verification refuses extra entries, changed builds, invalid signatures and overwrites',
  {skip: process.platform!=='win32'}, t=>{
    const root=mkdtempSync(join(tmpdir(),'lean m12 '))
    t.after(()=>rmSync(root,{recursive:true,force:true}))
    const script=fileURLToPath(new URL('../scripts/m12/verify-windows.ps1',import.meta.url))
    const exe=join(root,'lean-engine.exe')
    const destination=join(root,'candidate')
    const expected=imageDigest(fixture(false),'unsigned')
    function reject(digest,message){
      const result=spawnSync('pwsh',['-NoProfile','-NonInteractive','-File',script,
        '-SignedDir',root,'-OutputDir',destination,'-BuildDigest',digest,'-SignerThumbprint','a'.repeat(40)],
        {encoding:'utf8',windowsHide:true,env:{...process.env,NO_COLOR:'1'}})
      assert.ifError(result.error)
      assert.notEqual(result.status,0)
      assert.match(result.stderr,message)
      assert.equal(existsSync(destination),false)
    }
    writeFileSync(exe,fixture(true))
    reject('0'.repeat(64),/differs from the tested build/)
    reject(expected,/Untrusted, unexpected or untimestamped signature/)
    writeFileSync(join(root,'other.exe'),fixture(false))
    reject(expected,/must contain exactly/)
    const previous=join(root,'other.exe')
    const collision=spawnSync('pwsh',['-NoProfile','-NonInteractive','-File',script,
      '-SignedDir',root,'-OutputDir',previous,'-BuildDigest',expected,'-SignerThumbprint','a'.repeat(40)],
      {encoding:'utf8',windowsHide:true})
    assert.ifError(collision.error)
    assert.notEqual(collision.status,0)
    assert.match(collision.stderr,/Choose a new output directory/)
    assert.deepEqual(readFileSync(previous),fixture(false))
})

test('the signing configuration targets only the root executable',()=>{
  const xml=readFileSync(new URL('../signpath/windows-x64.xml',import.meta.url),'utf8')
  assert.equal(xml.replace(/>\s+</g,'><').trim(),
    '<artifact-configuration xmlns="http://signpath.io/artifact-configuration/v1">'+
    '<zip-file><pe-file path="lean-engine.exe"><authenticode-sign/></pe-file></zip-file></artifact-configuration>')
})
