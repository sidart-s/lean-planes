# M17 offline pilot

The provisional `m17-supervised-v1` fixture set was labeled by a separate agent before selection. It is a synthetic mechanism check. The supervised Linux baseline, independent candidate grades and live measurements remain open.

## Routing

Both arms use the same safety checks before choosing roles. The fixed control schedules explorer, writer and reviewer for each dispatchable case. The automatic arm selected the following roles. Neither arm accepts or publishes work.

| Case | Automatic selection | Supervised outcome |
| --- | --- | --- |
| Routine | Writer | Local review |
| Search | Explorer, writer, reviewer | Local review |
| Risky contract | Human | Decision |
| Two failed repairs | Explorer, writer, reviewer | Local review |
| Ambiguity and sensitive permissions | Human for each | Decision |
| Invalid evidence, exhausted budget, interrupted spend and path conflict | No dispatch for each | Blocked |

Each arm matched 10/10 supervision labels. These are routing decisions, with zero model deliveries graded. The selector uses trusted scope, path risk and controller signals. It does not infer signals from free text. The original P1–P4 experiments and fixed ticket default remain unchanged.

## Evidence retrieval

The JavaScript literal search ran on authorized synthetic snapshots. Both arms covered 14/14 relevant files over 10 tasks. Full context returned 35 files and scoped context returned 14. These fixtures contain explicit matching identifiers. This does not establish recall for implicit dependencies or semantic search.

Isolated V8 used a millisecond clock. Each arm warmed up for 100 passes over the ten tasks. Eight alternating batches per arm each performed 10,000 fresh lookups including label checks.

| Arm | Batch times in ms | Median in ms |
| --- | --- | --- |
| Full | 18, 15, 14, 14, 12, 11, 11, 10 | 13 |
| Scoped | 19, 11, 16, 14, 45, 16, 17, 15 | 16 |

The scoped median was higher in this run. A separate run had full and scoped medians of 15 and 15.5 ms. Timing is noisy. No native engine comparison was made because M9 parity remains open.

## Release decision

Retain the fixed baseline on all ten cases for both changes. Delivery pass rate, first-pass rate, verified regressions, model tokens, provider cost, subscription usage and cost per verified success are unavailable. File counts do not measure tokens. No model requests were made.

For later evaluation, call `replay(clock, measurements)`. Supply separate `routing` and `context` comparisons under each fixture kind. Each comparison takes `control` and `trial` arrays with one final row per assigned task. Use the same nonempty experiment and distinct task IDs across both arms, aggregate all attempts into each row, and include independent boolean `verified`, `firstPass` and `critical` labels plus `input`, `output`, `elapsedMs` and `usd`. Keep subscription accounting separate. Inspect individual losses and repeat inconclusive comparisons. The report never enables a route.

## Reproduction

Run `node bench/m17/replay.mjs` on Linux with the repository's supported Node version. Run `node --test tests/automatic.test.mjs tests/context17.test.mjs tests/route-release.test.mjs tests/route-replay.test.mjs bench/routing.test.mjs` for regressions. This session used isolated V8 with stripped module and TypeScript syntax, assertion substitutes, a simulated host, a simplified secret detector and opaque IDs for digests. The historical Git revision holdout test and native Node execution remain pending.
