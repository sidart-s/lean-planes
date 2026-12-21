from pathlib import Path as P
import json,collections,re,hashlib
pool=json.loads(P('pool/manifest.json').read_text())
groups=collections.defaultdict(list)
for t,line in zip(pool,open('controls.jsonl',encoding='utf8')):
 try:c=json.loads(line)
 except ValueError:break
 assert t['id']==c['id']
 a,b=c['base'],c['reference']
 if b.get('status')!='pass' or a['tests']!=b['tests']:continue
 t['count']=b['tests']
 t['symptoms']=sorted(set(k.split('::')[-1].split('[')[0] for k in a['failed']))
 groups[t['repo']].append(t)
print(len(pool),{k:len(v) for k,v in groups.items()})
if len(P('controls.jsonl').read_text().splitlines())!=len(pool):quit()
selected=[g[i] for i in range(18) for g in groups.values() if i<len(g)][:40]
assert len({t['revision'] for t in selected})==40
print(collections.Counter(t['repo'] for t in selected),sum(t['count'] for t in selected))
for t in selected:print(t['repo'],t['title'][:65])
P('tasks.json').write_bytes(json.dumps(selected,indent=2).encode())
