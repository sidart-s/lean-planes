# Six-repository rerun

**36 of 40 tasks (90%) passed automatically.** All 40 started from their pinned parent sources with fresh proposals. No earlier answers or assisted edits counted. This measures a known cohort after tuning. A new holdout is needed to estimate generalization.

| Stage | Previous run | Rerun |
|---|---:|---:|
| First proposal | 24 | 23 |
| After up to three Sonnet proposals | 29 | 33 |
| After up to three additional Opus proposals | 30 | 36 |

The rerun used 81 proposals and 136 calls. Recorded API-equivalent usage was $5.1764, up from $4.5418. Separate Opus reviews, exact test counts, zero skips, original doctest preservation and independent replay remained required. All 36 accepted patches passed replay, covering 12,455 module checks across revisions. The suite covers the selected test modules. Repeated tests at different revisions count separately.

| Repository | Previous | Rerun |
|---|---:|---:|
| Bottle | 6/9 | 8/9 |
| JMESPath | 2/2 | 2/2 |
| Markdown | 3/3 | 2/3 |
| Packaging | 5/10 | 9/10 |
| SQLParse | 6/6 | 6/6 |
| xmltodict | 8/10 | 9/10 |

## Changes and remaining failures

The runner now collects bounded pytest assertions, exception patterns and mock failures from the parent and subsequent attempts. Recovery receives the last unsuccessful proposal and its diagnostic. Prompt guidance covers HTTP validators, legacy closures, namespaces, parser escapes and dependency traversal. Deprecated module migrations can propose import-only changes. The test and reference files stay read-only.

Seven previous failures passed. These covered ETags, closure warnings, comment validation, non-ASCII license references, set-valued markers, sibling include errors and plain marker strings. Three remained unresolved and one regressed.

| Task | Final observation |
|---|---|
| 2d57ce2b15 | Packaging validation missed the expected leaf resolution call. |
| d1f2ab570d | Bottle still lacked the public new_module binding. |
| a6bf885947 | xmltodict treated a namespace URI as part of an element name. |
| 7d0d95ab1a | Markdown regressed on the recursion boundary. The final nesting depth was 10 where the check required less than 10. |

All four exhausted both stages and remain failures. Keep human approval. Windows signing and macOS remain deferred.

## Offline verification

From the repository root, run the following without model calls.

    node bench/production/fresh40/report.mjs --rerun
    node --test bench/production/fresh40/adapter.test.mjs
    python -B bench/production/fresh40/test_imports.py

See the [per-task results](results.json), [replay evidence](replay.jsonl) and [previous run](../RESULTS.md).
