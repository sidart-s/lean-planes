import json,subprocess,re,concurrent.futures,sys
from pathlib import Path
def check(t):
 def arm(k):
  try:
   r=subprocess.run([sys.executable,'-B','-m','pytest','-q','--tb=line','-p','no:cacheprovider','--disable-warnings',*t['suites']],cwd=t['id']+'/'+k,capture_output=True,timeout=12)
  except subprocess.TimeoutExpired:return {}
  out=r.stdout.decode(errors='replace').strip().splitlines()
  last=out[-1] if out else ''
  count=sum(map(int,re.findall(r'(\d+) (?:failed|passed)',last)))
  failed=[s[7:].split(' - ')[0][:180] for s in out if s.startswith('FAILED ')]
  valid=count and not re.search('skipped|error|xfail|xpass|deselected',last)
  return dict(tests=count,failed=failed,status='pass' if valid and r.returncode==0 else 'fail' if valid and r.returncode==1 and failed else 'invalid')
 a=arm('base')
 b=arm('reference') if a.get('status')=='fail' else {}
 return dict(id=t['id'],base=a,reference=b)
with concurrent.futures.ThreadPoolExecutor(4) as ex:
 for r in ex.map(check,json.loads(Path('manifest.json').read_text())):
  print(json.dumps(r),flush=True)
