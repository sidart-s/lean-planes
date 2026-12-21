"""Materialize public, pinned More Itertools revisions. Never import upstream code here."""
import ast, pathlib, subprocess, sys, json
P=pathlib.Path
repo, out=sys.argv[1:3]
def git(*args):
    return subprocess.check_output(['git','--git-dir='+repo,*args]).decode('utf8')
def build(short):
    rev=git('rev-parse',short+'^{commit}').strip()
    base=git('rev-parse',rev+'^').strip()
    changes=git('diff','--name-only',base,rev).splitlines()
    module='recipes' if 'tests/test_recipes.py' in changes else 'more'
    file='more_itertools/'+module+'.py'
    test='tests/test_'+module+'.py'
    paths=['more_itertools/__init__.py','more_itertools/more.py','more_itertools/recipes.py','tests/__init__.py',test]
    for ref,arm in [(base,'base'),(rev,'reference')]:
        for f in paths:
            p=P(out,short,arm,f)
            p.parent.mkdir(parents=True,exist_ok=True)
            data=git('show',(rev if f==test else ref)+':'+f)
            p.write_bytes(data.encode())
    def read(arm,f):return P(out,short,arm,f).read_text('utf8')
    def blocks(source):
        lines=source.splitlines(True)
        return {n.name:''.join(lines[n.lineno-1:n.end_lineno]) for n in ast.parse(source).body if isinstance(n,(ast.FunctionDef,ast.ClassDef))}
    before=blocks(read('base',file))
    after=blocks(read('reference',file))
    targets=[n for n in after if n in before and before[n]!=after[n]]
    oldtests=blocks(git('show',base+':'+test))
    newtests=blocks(read('reference',test))
    suites=['tests.test_'+module+'.'+name for name in newtests if name.endswith(('Tests','Test')) and oldtests.get(name)!=newtests[name]]
    return dict(id=short,revision=rev,base=base,title=git('show','-s','--format=%s',rev).strip(),file=file,targets=targets,suites=suites)
pool="""c629214 fbd5513 af341af e6ce1b0 71e070b 67fcf64 f89d7a3 2b8d5cd def2dab e426d25 752799b 6b1907d ce676d2 7847d43 0e6acdf 958990e f51a53b edb3346 71b46b0 d71c4ad be5793a 06f3181 073d234 5e6ae76 867798d b0106ba 37ae0d6 cca3294 ae37eb3 e733192 fb95291 080fb13 4bd0bd8 ab72fc8 cd0a3a8 9245cd0 db4630b cfea57a 8208096 355f590 1fd388b d64a7d6 43decdd de81c47""".split()
if __name__=='__main__':
    manifest=[]
    for key in pool:
        item=build(key)
        print(key,item['targets'],item['suites'],flush=True)
        manifest.append(item)
    P(out,'manifest.json').write_text(json.dumps(manifest,indent=2),encoding='utf8')
