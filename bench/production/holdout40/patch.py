import ast, json, sys, hashlib
from audit import preserved
from pathlib import Path
def blocks(source,names):
    lines=source.splitlines(True)
    return {n.name:''.join(lines[n.lineno-1:n.end_lineno]) for n in ast.parse(source).body
            if isinstance(n,(ast.FunctionDef,ast.ClassDef)) and n.name in names}

def patch(source,names,answer,allow_imports=False):
    original=source
    answer=answer.strip()
    if answer.startswith('```json\n') and answer.endswith('\n```'):
        answer=answer[8:-4]
    edits=json.loads(answer)
    if not isinstance(edits,list) or not 1<=len(edits)<=16:raise ValueError('format')
    parts=blocks(source,names)
    for edit in edits:
        if not isinstance(edit,dict) or set(edit) not in ({'old','new'},{'target','old','new'}):raise ValueError('format')
        old,new=edit['old'],edit['new']
        if not isinstance(old,str) or not isinstance(new,str) or not old.strip() or old==new:raise ValueError('edit')
        if allow_imports and edit.get('target')=='@imports':
            nodes=[n for n in ast.parse(source).body if isinstance(n,(ast.Import,ast.ImportFrom))]
            matches=[ast.get_source_segment(source,n) for n in nodes]
            matches=[m for m in matches if old in m]
            if len(matches)!=1 or source.count(matches[0])!=1 or matches[0].count(old)!=1:raise ValueError('import scope')
            changed=matches[0].replace(old,new)
            if not changed.strip() or not all(isinstance(n,(ast.Import,ast.ImportFrom)) for n in ast.parse(changed).body):raise ValueError('only imports')
            source=source.replace(matches[0],changed)
            continue
        matches=[key for key,s in parts.items() if edit.get('target',key)==key and s.count(old)]
        if not matches:raise ValueError('missing target or exact substring')
        if len(matches)!=1 or parts[matches[0]].count(old)!=1:raise ValueError('ambiguous')
        key=matches[0]
        body=parts[key]
        if source.count(body)!=1:raise ValueError('scope')
        parts[key]=body.replace(old,new)
        source=source.replace(body,parts[key])
    if blocks(source,names)!=parts:raise ValueError('scope')
    if not preserved(original,source):raise ValueError('changed upstream doctest')
    return source

def migration(t):
    title=t['title'].lower()
    return 'deprecat' in title and ('import' in title or 'module' in title)

def freeze(root,controls):
    rows=[json.loads(l) for l in Path(controls).read_text().splitlines()]
    tasks=[]
    for row,t in zip(rows,json.loads((root/'manifest.json').read_text()),strict=True):
        assert row['id']==t['id']
        a,b=row['base'],row['reference']
        if (a['status'],b['status'])!=('fail','pass') or a['tests']!=b['tests']:continue
        base=root/t['id']/'base'
        t['count']=b['tests']
        t['symptoms']=sorted(set(a['failed']))
        t['hashes']={str(p.relative_to(base).as_posix()):hashlib.sha256(p.read_bytes()).hexdigest() for p in sorted(base.rglob('*.py'))}
        tasks.append(t)
    assert len(tasks)==40
    print(json.dumps(tasks,indent=2))

if __name__=='__main__':
    if sys.argv[1]=='freeze':freeze(Path(sys.argv[2]),sys.argv[3])
    else:
        t=json.loads(Path(__file__).with_name('tasks.json').read_text())[int(sys.argv[2])]
        path=Path(sys.argv[3])/t['file']
        source=path.read_text('utf8')
        if sys.argv[1]=='show':
            print(''.join(blocks(source,t['targets']).values()))
        elif sys.argv[1]=='apply':
            try: path.write_bytes(patch(source,t['targets'],sys.stdin.buffer.read().decode(),migration(t)).encode())
            except (SyntaxError,ValueError,TypeError) as exc:
                print(str(exc)[:160],file=sys.stderr)
                sys.exit(2)
