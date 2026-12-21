# Automated recovery · 2026-12-21

**37 of 40 verified automatically (92.5%)** across the [prior run](../rerun/RESULTS.md) and one bounded recovery stage. This measures cumulative success on a known More Itertools cohort. We tuned API guidance after examining past failures. A fresh unseen cohort is still needed to estimate generalization.

The runner selected all five prior focused failures, started from pinned source and allowed up to three more proposals per task. Opus wrote the patches and reviewed them in separate tool-free calls. The runner supplied no assisted edits. The three accepted source digests differ from the previous assisted solutions. The original 34 passes were retained without rerunning them.

| Task | Recovery attempts | Outcome |
|---|---:|---|
| fbd5513 | 1 | Chunk boundaries passed 10 focused and 736 module checks |
| 71b46b0 | 1 | Window validation passed 7 focused and 690 module checks |
| 1fd388b | 2 | Index protocol passed 3 focused and 199 module checks |
| 080fb13 | 3 | Review rejected. Candidate and reference failed the seekable doctest |
| 43decdd | 3 | Review rejected negative index handling despite passing tests |
| de81c47 | 0 | Prior module failure retained. Candidate and reference skipped a version-specific test |

The three recoveries matched reference counts with zero skips and preserved the doctests. The 20 additional calls recorded $0.834180 in API-equivalent usage, bringing the two automatic stages to $3.440906. This excludes the earlier pilot and assisted work.

Run the offline audit from the repository root with
`node bench/production/report.mjs --recovery`.

To generate a new recovery sample with a configured Claude Pro account, Docker and the pinned task tree, use a new output directory. Results may vary.

    node bench/production/run.mjs --recover-pro SOURCE OUTPUT bench/production/rerun
    node bench/production/modules.mjs SOURCE OUTPUT
    python -B bench/production/audit.py SOURCE OUTPUT

The last command emits the audited module rows. Keep them alongside the corresponding attempts and receipts.
