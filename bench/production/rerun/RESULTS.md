# Recovery validation · 2026-12-21

The automated rerun verified **34 of 40 tasks (85%)**. Four subsequent developer-assisted repairs passed separate review and full module checks, bringing the combined result to **38 of 40 (95%)**. Keep acceptance supervised. The 90% target for delivery without intervention was missed by two tasks.

## Comparison

| Measure | Earlier run | Automated rerun | After assistance |
|---|---:|---:|---:|
| Assigned | 40 | 40 | 40 |
| Verified | 29 | 34 | 38 |
| Verified on first attempt | 29 | 27 | 27 |
| Unverified | 11 | 6 | 2 |

The 44 original before-and-after controls reproduced the 40-task manifest byte for byte. All work started from pinned More Itertools revisions. Issues, affected functions, test classes, module controls, strict verdicts and the denominator were preserved. This is a known cohort from one public Python library. Diagnostics informed the revised prompts. An independent unseen cohort is needed to measure generalization.

## What changed

Each writer can correct a failed patch twice using bounded error summaries. Target names disambiguate repeated snippets. A retry starts from the original source, must differ from earlier tested candidates and cannot bypass a reviewer. Existing doctest examples remain protected. The full-module audit checks the digest, reference, test count, skipped checks and original examples. Docker startup errors now stop execution separately from code failures.

The automated run made 107 provider calls across 58 attempts. Seven tasks recovered on retry. Six previous failures passed, and one previously passing task regressed (43decdd). First-pass success fell from 29 to 27. Recorded API-equivalent usage was $2.606726 or $0.0767 per verified result, up from $0.0581. The four additional Opus calls cost $0.127571. A stopped pilot used $0.407852 in recorded calls before its ambiguous verdict prompt was corrected. Any calls in flight when stopped are unmeasured. Recorded total was $3.142149, excluding developer time. These figures are not subscription charges.

## Original failures and follow-up

| Change | Outcome |
|---|---|
| f89d7a3, 0e6acdf | Automated. Nonpositive chunk sizes and exception contracts |
| 2b8d5cd | Automated retry. Preserve real bucket keys on lookup |
| 5e6ae76 | Automated. Repeat handling passed independent review |
| cd0a3a8, cfea57a | Automated. Scoped iterator and ordering edits |
| fbd5513 | Assisted. Respect zero-size laziness and negative-size validation |
| 71b46b0 | Assisted. Window width must be positive, unlike chunk size |
| 1fd388b | Assisted. Normalize all four window-size entry points using the index protocol |
| 080fb13 | Unverified. The new seek behavior conflicts with an existing doctest. Upstream [corrected the example later](https://github.com/more-itertools/more-itertools/commit/fa2518e568b87b5030fe0659b5074abcb716793b). |
| de81c47 | Unverified. The historical transpose tests have incompatible version guards. The Python 3.11 candidate and reference each skipped one test. [Upstream later retired the obsolete branch](https://github.com/more-itertools/more-itertools/commit/6d5dee985a91d3ba39d3397580054d3c08249566). |

The additional regression, 43decdd, passed after a separate assisted correction for negative index bounds. I wrote four distinct patches with clarified API contracts after examining failures. They are recorded in [assisted edits](assisted-edits.json). An initial Docker-unavailable attempt made no provider calls and supplied no results. The same four patches were retested once Docker was available. They passed 24 targeted tests and 1,817 candidate module checks plus matching reference checks. The assisted cases are excluded from the automatic score.

## Audit

Run the following from the repository root. These commands make no model calls.

    node bench/production/report.mjs
    node bench/production/report.mjs --rerun
    node bench/production/report.mjs --rerun --assisted
    node --test tests/repair-recovery.test.mjs tests/approval.test.mjs tests/production.test.mjs
    python -B bench/production/test_patch.py

The original receipts remain in the parent folder. This folder holds the new controls, calls, attempts and module evidence. Review records contain outcomes and counters only. The two task exceptions remain failures under the original criteria. Windows signing and macOS remain deferred.
