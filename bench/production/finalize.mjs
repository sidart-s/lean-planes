import {adjudicate} from '../../scripts/approval.mjs'
const clean=(s,min)=>s?.passed===true&&Number.isSafeInteger(s.count)&&s.count>=min&&
  typeof s.digest==='string'&&/^[a-f0-9]{64}$/.test(s.digest)&&Array.isArray(s.failed)&&!s.failed.length
export function finalize(focused,modules,expected){
  const candidate=modules?.candidate,reference=modules?.reference
  const passed=focused?.passed===true&&focused.expected===expected&&modules?.checksPreserved===true&&
    typeof focused.id==='string'&&focused.id===modules?.id&&clean(candidate,expected)&&
    clean(reference,expected)&&candidate.digest===focused.digest&&candidate.count===reference.count
  return adjudicate({required:true,verdict:focused?.verdict,passed,correct:focused?.correct,expected})
}
