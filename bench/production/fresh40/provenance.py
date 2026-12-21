import subprocess,json,hashlib
from pathlib import Path
for t in json.load(open('tasks.json')):
 def git(*args):
  return subprocess.check_output(['git','--git-dir='+t['repo']+'.git',*args]).decode()
 prefix='src/' if 'src/'+t['file'] in git('diff','--name-only',t['base'],t['revision']).splitlines() else ''
 for arm,rev in [('base',t['base']),('reference',t['revision'])]:
  paths=git('ls-tree','-r',rev).splitlines()
  paths={p.split('\t')[1]:p.split('\t')[0].split()[-1] for p in paths if '\t' in p}
  for f in t['hashes']:
   if arm=='base' and f.startswith(('tests/','test/')):continue
   data=Path('pool',t['id'],arm,f).read_bytes()
   key=f if f.startswith(('tests/','test/')) else prefix+f
   assert hashlib.sha1(b'blob '+str(len(data)).encode()+b'\0'+data).hexdigest()==paths[key],(t['id'],f)
 print(t['id'],'ok')
