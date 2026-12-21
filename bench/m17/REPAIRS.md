# Claude Pro repair pilot · 2026-12-21

Both routes passed all four one-line fixture repairs. Automatic routing used 67% fewer input tokens including cache traffic and took 61% less elapsed time in this small sample. Keep the fixed serial baseline for general work. The narrow tasks, shared cache and absence of real project integration limit these findings.

| Exercise | Route | First pass / assigned | Calls | Uncached | Cache write | Cache read | Output | Seconds | API USD estimate | USD per success |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Method name | Fixed | 3/4 | 12 | 24 | 22865 | 8640 | 1078 | 66.693 | 0.0960443 | 0.032015 |
| Method name | Auto | 4/4 | 4 | 8 | 6482 | 3840 | 17 | 19.948 | 0.026498 | 0.006625 |
| Fixture repair | Fixed | 4/4 | 12 | 24 | 22938 | 11520 | 919 | 50.667 | 0.0968806 | 0.024220 |
| Fixture repair | Auto | 4/4 | 4 | 8 | 7482 | 3840 | 117 | 19.521 | 0.031498 | 0.007875 |

Each task ran serially under both policies, alternating order. Fixed used Haiku exploration, Sonnet writing and Opus review. Auto selected Sonnet alone for the low-risk tasks. All calls used low effort, safe mode, no tools and no session persistence. There were no retries or paired losses for auto. Estimates include failed work. The combined API equivalent was $0.2509209. Paid overages were disabled by account setting according to the operator. Subscription consumption was not measured.

The first exercise required an exact method name plus matching arithmetic examples. The fixed route failed the whole-number case. The initial receipts did not separate answer mismatch from reviewer rejection. The second exercise froze four mutations of the M6 budget fixture before dispatch. Each broke at least one check. An initial zero-entry mutation was discarded before dispatch because the tests missed it. Replacement lines had to reconstruct the reference byte for byte before running the two visible suites and four independent held-out and property suites. Fixed also required APPROVE. This strict rule excludes valid alternative repairs. Time includes provider calls and per-candidate verification, excluding setup and red controls.

Run `node bench/m17/repair-report.mjs` to verify the saved counters, ordering and aggregates offline. Run `node bench/m17/live-repair.mjs --offline --fixture` to check the red controls and reference. These commands do not contact a model. The Windows live harness requires a separate explicit opt-in and a confirmed subscription budget.
