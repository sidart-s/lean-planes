// An extra build-identity check, not a signature verifier. Authenticode trust
// and the expected signer are checked separately before running signed code.
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {fileURLToPath} from 'node:url'

export function imageDigest(bytes, mode) {
  if (!['unsigned','signed'].includes(mode)) throw Error('Specify unsigned or signed')
  const u16 = i => bytes.readUInt16LE(i)
  const u32 = i => bytes.readUInt32LE(i)
  const pe = u32(60)
  const optional = pe+24
  if (u16(0)!==0x5a4d || pe<64 || u32(pe)!==0x4550 || u16(pe+4)!==0x8664 ||
      u16(pe+20)!==240 || u16(optional)!==0x20b || u32(optional+108)!==16 ||
      optional+240>bytes.length) throw Error('Expected a Windows x64 PE32+ image')

  const directory = optional+112+4*8
  const offset = u32(directory)
  const size = u32(directory+4)
  if (mode==='signed') {
    // The release policy accepts exactly one appended PKCS#7 WIN_CERTIFICATE.
    if (offset<optional+240 || offset%8 || size<16 || size%8 || offset+size!==bytes.length ||
        u32(offset)<=8 || Math.ceil(u32(offset)/8)*8!==size ||
        u16(offset+4)!==0x200 || u16(offset+6)!==2)
      throw Error('Invalid or unexpected PE certificate table')
  } else if (offset || size || bytes.length%8) {
    throw Error('Expected an aligned unsigned build')
  }
  const body = Buffer.from(bytes.subarray(0,offset || bytes.length))
  body.fill(0,optional+64,optional+68) // PE checksum
  body.fill(0,directory,directory+8)  // certificate location and size
  return createHash('sha256').update(body).digest('hex')
}

if (process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  const [, ,mode,file] = process.argv
  console.log(imageDigest(readFileSync(file),mode))
}
