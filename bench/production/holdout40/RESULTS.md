# Seven-repository holdout checkpoint

**Incomplete.** Claude Pro reached its five-hour limit on 21 December 2026. The 90% threshold requires 36 independently verified tasks. No final success rate is available.

Of 40 frozen assignments, 15 have first-stage decisions. Fourteen passed independent replay (521 module checks). One Pathspec task requires recovery. Five tasks were interrupted and 20 have not started. No assisted edits count. The model calls with provider errors did not produce usable results.

The screen tested 176 candidates. Forty-three showed a failing parent and passing upstream reference with equal test counts and no skips. Round-robin selection froze 14 Boltons, 13 Cachetools, five Tomli, four Parse, two wcwidth, one Pathspec and one Tenacity task. These repositories are new to this benchmark. Public model training exposure is unknown. See [sources](sources.json) and [manifest](tasks.json).

The first stage used the fresh40 runner from commit 2dc3cfe. The resume script carries forward the attempt numbers, rejected digests, feedback, stored proposals and usage. The original per-task limits remain three Sonnet proposals and three Opus recovery proposals, each subject to full selected-module checks and separate Opus approval. The full report requires both stages and all approved replays. Run node checkpoint.mjs here for the offline checkpoint audit.
