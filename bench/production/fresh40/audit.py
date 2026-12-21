"""Bind immutable upstream doctest examples and file hashes to full-module evidence."""
import ast, doctest, hashlib, json, sys
from pathlib import Path

def examples(source):
    result = {}
    def visit(node, scope):
        doc = ast.get_docstring(node) or ''
        parser = doctest.DocTestParser()
        group = [(e.source, e.want, e.exc_msg, e.options) for e in parser.get_examples(doc)]
        if group:
            result[scope] = group
        for child in node.body:
            if isinstance(child,(ast.FunctionDef,ast.AsyncFunctionDef,ast.ClassDef)):
                visit(child,scope+'.'+child.name)
    visit(ast.parse(source),'')
    return result

def preserved(original, candidate):
    updated=examples(candidate)
    for scope, values in examples(original).items():
        remaining=iter(updated.get(scope,[]))
        if not all(value in remaining for value in values):
            return False
    return True

if __name__=='__main__':
    src,dest=map(Path,sys.argv[1:3])
    tasks={t['id']:t for t in json.loads(Path(__file__).with_name('tasks.json').read_text())}
    for line in (dest/'modules.jsonl').read_text().splitlines():
        r=json.loads(line)
        t=tasks[r['id']]
        f=t['file']
        data=(src/t['id']/'base'/f).read_bytes()
        candidate=(dest/t['id']/f).read_bytes()
        if hashlib.sha256(data).hexdigest()!=t['hashes'][f] or hashlib.sha256(candidate).hexdigest()!=r['candidate']['digest']:
            raise ValueError('digest mismatch')
        r['checksPreserved']=preserved(data,candidate)
        print(json.dumps(r,separators=(',',':')))
