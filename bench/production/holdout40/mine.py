import ast,subprocess as sp,json,re,io,tarfile,hashlib,concurrent.futures,warnings
from pathlib import Path as P
warnings.simplefilter('ignore')
def blocks(s):
 lines=s.splitlines(True)
 return {n.name:''.join(lines[n.lineno-1:n.end_lineno]) for n in ast.parse(s).body if isinstance(n,(ast.ClassDef,ast.FunctionDef))}
def mine(g):
 name=g.name[:-4]
 def git(*a):return sp.check_output(['git','-c','core.autocrlf=false','--git-dir='+str(g),*a],stderr=sp.DEVNULL)
 rows=[]
 for entry in git('log','--no-merges','--format=@@%H %P %s','--name-only','--since=2015-01-01').decode(errors='replace').split('@@')[1:]:
  if len(rows)>=18:break
  try:
   h,*paths=entry.strip().splitlines()
   rev,parent,title=h.split(' ',2)
   files=[p for p in paths if p.endswith('.py') and p.startswith(('src/','boltons/','marshmallow/','pydash/','gpxpy/','tenacity/','pluggy/','pathspec/','cachetools/','dotenv/','wcwidth/','natsort/','tomli/','parse.py','parse/','humanize/'))]
   tests=[p for p in paths if re.fullmatch(r'tests?/(?:\w+/)*test\w*\.py',p)]
   if re.search(r'\bDoS\b|security|CVE|injection|vulnerab|exploit|denial of service|ReDoS|untrusted|XSS|traversal',title,re.I):continue
   if len(files)!=1 or len(tests)!=1:continue
   f=files[0];test=tests[0]
   if not re.fullmatch(r'[\w/.]+',f) or '..' in f:continue
   old=git('show',parent+':'+f);new=git('show',rev+':'+f)
   a,b=blocks(old.decode()),blocks(new.decode())
   targets=[k for k in a if k in b and a[k]!=b[k]]
   if not targets or sum(len(a[k]) for k in targets)>10000:continue
   if any(k not in a for k in b):continue
   key=rev[:10]
   root=P('pool',key)
   prefix='src/' if f.startswith('src/') else ''
   package=f.split('/')[int(bool(prefix))]
   with tarfile.open(fileobj=io.BytesIO(git('archive',rev,prefix+package,test.split('/')[0]))) as tar:
    for m in tar:
     path=m.name.removeprefix(prefix)
     if not m.isfile() or not re.fullmatch(r'[\w/]+\.py',path):continue
     if path.startswith(('test/','tests/')) and path!=test and path.split('/')[-1] not in ('__init__.py','tools.py','conftest.py','utils.py','helpers.py'):continue
     data=tar.extractfile(m).read()
     for arm in ['base','reference']:
      p=root/arm/path
      p.parent.mkdir(exist_ok=True,parents=True)
      p.write_bytes(old if arm=='base' and path==f.removeprefix(prefix) else data)
   file=f.removeprefix(prefix)
   if (root/'reference'/file).read_bytes()!=new or not (root/'base'/test).exists():continue
   rows.append(dict(id=key,repo=name,revision=rev,base=parent,title=title,file=file,targets=targets,suites=[test],hashes={p.relative_to(root/'base').as_posix():hashlib.sha256(p.read_bytes()).hexdigest() for p in sorted((root/'base').rglob('*.py'))},referenceHash=hashlib.sha256(new).hexdigest()))
  except (ValueError,KeyError,SyntaxError,sp.CalledProcessError,OSError,tarfile.TarError):continue
 print(name,len(rows),flush=True)
 return rows
with concurrent.futures.ThreadPoolExecutor(5) as ex:
 groups=list(ex.map(mine,sorted(P().glob('*.git'))))
P('pool/manifest.json').write_text(json.dumps([group[i] for i in range(18) for group in groups if i<len(group)]))
