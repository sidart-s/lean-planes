import json,collections,pathlib,re
P=pathlib.Path
tasks=[]
for t,line in zip(json.loads(P('pool/manifest.json').read_text()),open('controls.jsonl',encoding='utf8')):
 try:c=json.loads(line)
 except:break
 assert t['id']==c['id']
 a,b=c['base'],c['reference']
 if b.get('status')!='pass' or a['tests']!=b['tests']:continue
 t['count']=b['tests']
 t['symptoms']=sorted(set(k.split('::')[-1].split('[')[0] for k in a['failed']))
 tasks.append(t)
print(len(tasks),collections.Counter(t['repo'] for t in tasks))
for t in tasks[:40]:print(t['repo'],t['title'][:70])
groups=collections.defaultdict(list)
for t in tasks:
 if not re.search(r'\bDoS\b|security|CVE|injection|vulnerab|exploit|denial of service|ReDoS|untrusted|XSS|traversal',t['title'],re.I):groups[t['repo']].append(t)
selected=[g[i] for i in range(22) for g in groups.values() if i<len(g)][:40]
assert len(set(t['revision'] for t in selected))==40
assert not set(t['revision'] for t in selected).intersection(t['revision'] for t in json.loads(P('../tasks.json').read_text()))
print(collections.Counter(t['repo'] for t in selected),sum(t['count'] for t in selected))
P('tasks.json').write_bytes(json.dumps(selected,indent=2).replace('\n','\r\n').encode())
