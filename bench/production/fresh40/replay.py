import json,re,hashlib,time,subprocess,concurrent.futures,sys
from pathlib import Path
from audit import preserved
from patch import patch,migration
def digest(p):return hashlib.sha256(p.read_bytes()).hexdigest()
tasks=json.loads(Path('tasks.json').read_text())
assert digest(Path('tasks.json'))=='ba33f90a06732c79acc9f507cf5a07ce488b9b45b0181b727ec7d6cd5cddcd3d'
def rows(path):
 if not path.exists():return []
 return [json.loads(l) for l in path.read_text().splitlines() if l.endswith('}')]
def verify(t,stage,event):
 id=t['id']
 arm=Path(stage,id)
 base=Path(sys.argv[1] if len(sys.argv)>1 else 'pool',id,'base')
 ref=Path(sys.argv[1] if len(sys.argv)>1 else 'pool',id,'reference')
 f=t['file']
 for root,sha in [(base,t['hashes'][f]),(arm,event['digest']),(ref,t['referenceHash'])]:
  assert {p.relative_to(root).as_posix():digest(p) for p in root.rglob('*.py')}=={**t['hashes'],f:sha}
 original=(base/f).read_text('utf8')
 final=(arm/f).read_text('utf8')
 answer=Path(stage,id+'.'+str(event['attempt'])+'.answer').read_text('utf8')
 assert patch(original,t['targets'],answer,migration(t))==final and preserved(original,final)
 cmd=['docker','run','--rm','--read-only','--tmpfs','/tmp:rw,noexec,size=64m','--network','none','--cap-drop','ALL','--security-opt','no-new-privileges','--user','65534:65534','--pids-limit','32','--cpus','1','--memory','384m','-v',str(arm.resolve())+':/task:ro','-w','/task','3cfddc111358c74b79685a81cb0236c38d7d5caee8d19a67ca2c444985ecf511','timeout','12','python','-B','-m','pytest','-q','--tb=line','-p','no:cacheprovider','--disable-warnings',*t['suites']]
 r=subprocess.run(cmd,capture_output=True,timeout=90)
 if r.returncode==125:raise RuntimeError(r.stderr[:120])
 summary=r.stdout.decode(errors='replace').strip().splitlines()[-1]
 passed=r.returncode==0 and bool(re.fullmatch(str(t['count'])+r' passed(?:, \d+ warnings?)? in [\d.]+s.*',summary))
 return dict(id=id,stage=stage,digest=event['digest'],checksPreserved=True,summary=summary,passed=passed)
file=Path('replay.jsonl')
done={r['id'] for r in rows(file)}
with concurrent.futures.ThreadPoolExecutor(2) as ex:
 for i in range(400):
  todo=[]
  for stage in ['main','second']:
   for r in rows(Path(stage,'receipts.jsonl')):
    if r.get('focusedPass') and r['id'] not in done:
     t=next(t for t in tasks if t['id']==r['id'])
     todo.append(ex.submit(verify,t,stage,r))
     done.add(t['id'])
  for future in todo:
   result=future.result()
   with file.open('a') as fp:print(json.dumps(result),file=fp)
  initial=[r for r in rows(Path('main/receipts.jsonl')) if 'reason' in r]
  recovered=[r for r in rows(Path('second/receipts.jsonl')) if 'reason' in r]
  if len(initial)==40 and len(recovered)==sum(not r['focusedPass'] for r in initial) and not todo:break
  time.sleep(4)
