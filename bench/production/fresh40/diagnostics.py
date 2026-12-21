import json,subprocess,re,concurrent.futures
from pathlib import Path
tasks={t['id']:t for t in json.loads(Path('tasks.json').read_text())}
def run(r):
 t=tasks[r['id']]
 arm=Path('second',t['id'])
 cmd=['docker','run','--rm','--read-only','--tmpfs','/tmp:rw,noexec,size=64m','--network','none','--cap-drop','ALL','--security-opt','no-new-privileges','--user','65534:65534','--pids-limit','32','--cpus','1','--memory','384m','-v',str(arm.resolve())+':/task:ro','-w','/task','3cfddc111358c74b79685a81cb0236c38d7d5caee8d19a67ca2c444985ecf511','timeout','12','python','-B','-m','pytest','-q','--tb=line','-p','no:cacheprovider','--disable-warnings',*t['suites']]
 result=subprocess.run(cmd,capture_output=True,timeout=90)
 s=result.stdout.decode(errors='replace').splitlines()
 return dict(id=t['id'],repo=t['repo'],summary=s[-1] if s else str(result.returncode),error=next((l[:155] for l in s if re.match(r'^[^ ]+:[0-9]+: ',l)),''),diagnostics=sum(' - ' in l for l in s if l.startswith('FAILED ')))
with concurrent.futures.ThreadPoolExecutor(2) as ex:
 for row in ex.map(run,[r for r in map(json.loads,Path('second/receipts.jsonl').read_text().splitlines()) if r.get('reason') in ('tests','duplicate')]):print(json.dumps(row))
