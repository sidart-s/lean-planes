from pathlib import Path
import json,collections
repos=dict(zip(['bottle','jmespath.py','markdown','packaging','sqlparse','xmltodict'],['bottlepy/bottle','jmespath/jmespath.py','Python-Markdown/markdown','pypa/packaging','andialbrecht/sqlparse','martinblech/xmltodict']))
d=json.loads(Path('results.json').read_text())
s=d['summary']
rows=d['results']
tasks={t['id']:t for t in json.loads(Path('tasks.json').read_text())}
n=s['verified']
report=['# Fresh multi-repository repair validation','',f"**{n}/40 ({n*2.5:g}%)** passed automatically. The 90% target required 36 verified repairs. "+(f"The run fell short by {36-n}." if n<36 else 'The run met the target.'),'',
'| Repository | Assigned | First attempt | After Sonnet retries | After Opus recovery | Final rate |',
'|---|---:|---:|---:|---:|---:|']
for repo,g in [*s['repos'].items(),('Total',s)]:
 report.append(f"| {repo} | {g['assigned']} | {g['first']} | {g['main']} | {g['verified']} | {100*g['verified']/g['assigned']:.1f}% |")
report+=['','## What failed\n\nAll ten remaining proposals failed tests again in isolated containers. Packaging accounted for five failures, Bottle three and xmltodict two. Failures included exception messages, dependency resolution calls, HTTP caching, namespace preservation and a missing module-level helper. The edit rules limit repairs to existing definitions, which can prevent changes to module-level APIs.\n\nThe pytest adapter looked for short error messages after a separator in failure summaries. In seven of ten final failure replays, pytest put the useful details on other lines. The runner would supply only a generic diagnostic for that output. This is a limitation of the validation adapter. Its effect on the score is unknown. Capture bounded assertion details in a future run and validate on a new cohort. See [diagnostic replay](diagnostics.jsonl).\n\n## Evidence and limits','',
f"All 40 assignments stayed in the denominator. The first stage allowed up to three Sonnet proposals. A second stage gave each unresolved task up to three new Opus proposals. Separate Opus calls evaluated candidates that passed their complete selected test module. Recovery added one verified task. No developer edits or prior More Itertools repairs counted.",
'',f"The runner recorded {s['attempts']} proposals and {sum(x['calls'] for x in s['usage'])} total calls. Recorded API-equivalent usage was ${sum(x['usd'] for x in s['usage']):.4f}. This is a usage estimate for Claude Pro. An initial Docker identifier error interrupted testing before any verdicts. All four initial writer outputs were reused and counted once.",
'',f"The independent replay covered {s['checks']:,} passing checks across verified tasks. These include repeated tests at different revisions. The runner checks the changed test module, not every project test. Original doctests were checked for preservation. Every candidate had to match its reference test count with no skipped tests and receive an exact approval.",
'','The benchmark uses historical Python changes that fit one source file, one test module and existing definitions. The screen considered 131 candidates, required a failing parent and passing reference, and selected round-robin across eligible repositories after filtering security-related titles. Source files were checked against their Git revisions. Writers saw commit titles, target names, original definitions, import context, failing test names and bounded retry diagnostics. They did not receive reference patches or test files.',
'','These revisions were unseen in the prior benchmark. Public training exposure is unknown, and some tasks touch the same functions at different revisions. The previous 37/40 result used a tuned More Itertools cohort and a unittest harness. This run used pytest with an adapted local runner, so the two rates are descriptive. Keep approval supervised. Windows signing and macOS were outside scope.',
'','## Task ledger','','| Upstream change | Task | Proposals | Final outcome |','|---|---|---:|---|']
for r in sorted(rows,key=lambda r:(r['passed'],r['repo'])):
 t=tasks[r['id']]
 title=t['title'].replace('|','&#124;')
 label=r['reason'] if not r['passed'] else 'First attempt' if r['first'] else 'Sonnet retry' if r['main'] else 'Opus recovery'
 report.append(f"| [{r['repo']} {r['id']}](https://github.com/{repos[r['repo']]}/commit/{t['revision']}) | {title} | {r['attempts']} | {label} |")
report+=['','Failure labels describe the last proposal. A duplicate repeats an earlier candidate and gets no new review. A review rejection counts as failure even when the tests pass.','','Run `node report.mjs` from the evidence folder to verify the recorded calls, controls, retries, verdicts and replay digests without model calls. See [results.json](results.json) for the per-task totals.']
Path('RESULTS.md').write_text('\n'.join(report)+'\n',encoding='utf8')
