"""Execute pinned upstream changed test classes in isolated Python processes."""
import json,re,subprocess,sys,pathlib
def verify(cwd,suites):
    try:
        r=subprocess.run([sys.executable,'-B','-s','-m','unittest',*suites],cwd=cwd,
            stdin=subprocess.DEVNULL,capture_output=True,timeout=8)
    except subprocess.TimeoutExpired:
        return dict(status='timeout',tests=0)
    text=r.stderr.decode('utf8','replace')
    m=re.search(r'^Ran (\d+) tests? in ',text,re.M)
    n=int(m[1]) if m else 0
    status='invalid'
    if n and not r.returncode and text.strip().endswith('\nOK'):status='pass'
    if n and r.returncode==1 and 'FAILED (' in text and '_FailedTest' not in text:status='fail'
    return dict(status=status,tests=n,failed=re.findall(r'^(?:ERROR|FAIL): (\w+)',text,re.M))
if __name__=='__main__':
    for row in json.load(open('manifest.json')):
        print(json.dumps(dict(id=row['id'],**{k:verify(row['id']+'/'+k,row['suites']) for k in ['base','reference']})),flush=True)
