# Development validation · 2026-12-21

**29 of 40 repairs passed every check (72.5%). Keep human approval.** These were distinct historical changes in [More Itertools](https://github.com/more-itertools/more-itertools). No changes were submitted upstream. This measures single-attempt repairs in one Python library. It does not measure unattended delivery on current production tickets.

## Results

| Stage | Tasks passing | What stopped the others |
|---|---:|---|
| Original code fails and upstream fix passes | 40/40 | Four additional changes lacked a failing control and were excluded before dispatch |
| Scoped edit applied | 37/40 | Three invalid or out-of-scope edits |
| All targeted tests passed | 32/40 | Five repairs failed their issue tests |
| Independent model review passed | 31/40 | One reviewer veto |
| Complete module and integrity checks passed with review | 29/40 | Two results withheld after broader checks |

The upstream reference controls covered 359 targeted test executions. All 32 candidates passing targeted tests and the corresponding reference versions ran the full affected module, totaling 20,217 candidate test executions across revisions. Cases overlap between revisions. Six candidates reproduced the upstream source file exactly. The public history may have been present in training data.

The 40 Sonnet writer and 32 Opus reviewer calls used 299,761 input tokens including 232,066 cache writes, 67,551 cache reads and 144 uncached tokens, plus 22,126 output tokens. Total API-equivalent cost was $1.684248, including failed attempts, or $0.0581 per verified task. Cumulative task time was 556.368 seconds across two workers, excluding the separate full-module checks. There were no retries. No subscription charge or general cost reduction is inferred.

## Incorrect approval investigation

The previous worktree pilot recorded a model endorsement before validating the proposed values. Independent checks still prevented those two files from verifying. A skipped review also appeared as an approval. The revised flow checks the answer and executes pinned tests before requesting review. Only an explicit affirmative verdict after successful verification records approval. The execution loop now withholds approval on failed, unmetered and over-budget reviewer calls.

The [fresh fixed-route replay](approval-replay.jsonl) used 15 calls costing $0.164667 equivalent. All three incorrect files stopped before reviewer dispatch, including both prior false approvals. Two correct files passed. One correct file was withheld because the model returned extra prose after APPROVE. Raw free-form text is represented as INVALID. This is a conservative rejection. The independent check prevents an incorrect answer from receiving approval even if a model would have endorsed it.

Two broader checks changed provisional positive results in the development run. For 080fb13 the candidate updated an existing doctest expectation, and the upstream reference failed the original doctest. For de81c47 both runs skipped a transpose test. Neither qualified. The final gate requires the same candidate digest, passing control, matching nonzero test counts, preserved existing examples and no skipped checks. The original run recorded focused decisions before broader validation. Those fields are labeled focusedPass in the receipts. The patch parser now also blocks modified original examples before execution. No automatic acceptance was enabled.

## Reproduction and limitations

The [task manifest](tasks.json) pins the upstream commits, hashes, affected definitions and test classes. The prompt included the change title, failing test names, original definitions and import context. It excluded reference implementations and test bodies. The controller applies exact text edits to selected definitions only. Candidate code runs as an unprivileged user in a disposable, read-only, network-disabled Python 3.11 container with CPU, memory, process and time limits. Provider calls have no tools. The initial 32-process limit prevented upstream concurrency tests from creating threads. Full-module runs used 256 processes for both arms.

Run `node bench/production/report.mjs` from the repository root to validate the saved receipts and recompute totals. Run `python -B bench/production/test_patch.py` to check edit scope and example protection. The upstream source files, generated patches and free-form model responses are kept out of the published records. The offline report checks recorded evidence and cannot reconstruct the model outputs.

To rebuild the controls, use a full bare clone of the upstream repo with prepare.py and an empty output directory. Mount that directory read-only in the pinned image in run.mjs and run controls.py from the mounted directory with networking disabled. The freeze command in patch.py accepts the generated directory and controls JSONL. Compare its manifest with tasks.json before running the offline reference mode. Live runs require separate budget approval. Use modules.mjs for broader checks, followed by audit.py to attach the doctest audit before recomputing results.

## Individual outcomes

The linked upstream commits identify the historical tasks. The results are the benchmark candidates' outcomes.

| Upstream change | Targeted tests | Final result |
|---|---:|---|
| [c629214](https://github.com/more-itertools/more-itertools/commit/c629214760c78c0a2235e896d335cccfb3a64466) Fix numeric_range equality and hashing above sys.maxsize | 25 | Verified |
| [fbd5513](https://github.com/more-itertools/more-itertools/commit/fbd55137fe47b44f55190c3714c75f1b21bf834d) fix: validate the chunk size in chunked_even | 10 | Failed tests |
| [af341af](https://github.com/more-itertools/more-itertools/commit/af341af7fd98bd77246930eed7260ee64f83201e) Fix replace() leaking a padding value for an empty iterable | 10 | Verified |
| [e6ce1b0](https://github.com/more-itertools/more-itertools/commit/e6ce1b0f65a57c459fc5004ad84158447b65b0ac) Fix peekable slice with negative step and omitted stop unnecessarily caching entire iterable | 21 | Verified |
| [71e070b](https://github.com/more-itertools/more-itertools/commit/71e070b35d8c136484e91189719c2a4eccd36fc3) fix: honour a falsey key in all_unique | 6 | Verified |
| [67fcf64](https://github.com/more-itertools/more-itertools/commit/67fcf640477c78605580f5ee703a54c73c1e7a8a) fix: honour a falsey validator in bucket (#1308) | 10 | Verified |
| [f89d7a3](https://github.com/more-itertools/more-itertools/commit/f89d7a3331ba6b5421273e556c0a738e3dd1dd35) Issue 1304: make ichunked match chunked for n=0 and negative n | 8 | Failed tests |
| [2b8d5cd](https://github.com/more-itertools/more-itertools/commit/2b8d5cddce4ea01f88a973551cd50479cf5fa45f) Issue 1284: don't let a bucket lookup invent a key | 9 | Failed tests |
| [def2dab](https://github.com/more-itertools/more-itertools/commit/def2dabea858b6ecb84ee0c52e6e07929f2c409c) Fix one()/only() dropping a falsy user-supplied exception | 12 | Verified |
| [e426d25](https://github.com/more-itertools/more-itertools/commit/e426d256b90bcef9aa4509ea345fca68ff21ae0c) Reuse input iterators in zip_broadcast | 3 | Verified |
| [752799b](https://github.com/more-itertools/more-itertools/commit/752799b5c88e0823f1bd93e073edab0a6a7e5648) Preserve numeric_range values during reverse iteration | 23 | Verified |
| [6b1907d](https://github.com/more-itertools/more-itertools/commit/6b1907de293a655fb77881bf81948f95fd15bd7c) fix: seekable.peek/bool no longer drop items when maxlen is 0 | 16 | Verified |
| [ce676d2](https://github.com/more-itertools/more-itertools/commit/ce676d24136e6efa932df8a4f3bf4801b89e1dd0) Do not yield an empty list for an empty iterable when maxsplit is 0 | 25 | Verified |
| [7847d43](https://github.com/more-itertools/more-itertools/commit/7847d4324a581da8d0919734a8e50b2a6573b780) Don't mask TypeError raised while iterating in value_chain | 7 | Verified |
| [0e6acdf](https://github.com/more-itertools/more-itertools/commit/0e6acdf9b60765ecf9634d6f5c132ac1bebc616b) Raise a clear ValueError for negative n in chunked() | 7 | Failed tests |
| [958990e](https://github.com/more-itertools/more-itertools/commit/958990e22c4ab6daf434d89cf2b86d7a4a7a9e3c) Raise for negative slice sizes in sliced() | 6 | Verified |
| [f51a53b](https://github.com/more-itertools/more-itertools/commit/f51a53bfd2fe9504063a33ef5f4a73e30d82d0e2) fix: handle empty interleave_evenly input | 11 | Verified |
| [edb3346](https://github.com/more-itertools/more-itertools/commit/edb3346f835ca917efbfda5e2d6664ab952da369) Fix empty ranges in numeric_range.__reversed__ | 19 | Verified |
| [71b46b0](https://github.com/more-itertools/more-itertools/commit/71b46b06fb48abcd2f7a26d74c148a650d340386) Issue #1057: Raise exception for invalid size in windowed() | 7 | Invalid edit |
| [be5793a](https://github.com/more-itertools/more-itertools/commit/be5793a55f58ee29521d8cbc9f14019f5833454e) Two fixes for repeat with iterator arguments | 13 | Verified |
| [06f3181](https://github.com/more-itertools/more-itertools/commit/06f31819121eb0620d3165fda73a44cbf71b140d) Simplify nth_combination_with_replacement. Fix incorrect exception. | 4 | Verified |
| [073d234](https://github.com/more-itertools/more-itertools/commit/073d23421b60e05a99872e7b174902f4aa151f31) Fix support for iterators using "repeat" | 14 | Verified |
| [5e6ae76](https://github.com/more-itertools/more-itertools/commit/5e6ae76a61861156cee4adf37d324488ed55522f) Add repeat keyword argument to partial_product() | 7 | Review veto |
| [867798d](https://github.com/more-itertools/more-itertools/commit/867798d4cec55164b8cb184911b30e65097b40b8) Add repeat keyword argument to gray_product | 4 | Verified |
| [b0106ba](https://github.com/more-itertools/more-itertools/commit/b0106bae267a9b257ee1cb9241df706b68a81a0e) Add repeat keyword argument to product_index | 9 | Verified |
| [37ae0d6](https://github.com/more-itertools/more-itertools/commit/37ae0d6dd5e9bcc6f36979c94738d667d64d8968) Add repeat keyword argument to nth_product | 5 | Verified |
| [cca3294](https://github.com/more-itertools/more-itertools/commit/cca32949f12d473fd823e37a5530c30d2faa1332) fix last() when __reversed__ is None | 4 | Verified |
| [ae37eb3](https://github.com/more-itertools/more-itertools/commit/ae37eb38a1d3958d764ff3ec43107116dfe29135) Add more sample() tests and fix bug in strict option with counts | 11 | Verified |
| [e733192](https://github.com/more-itertools/more-itertools/commit/e733192454b73bbea8645e4dcbee95b13eba714c) Issue 916: lt only for is_sorted (#917) | 1 | Verified |
| [fb95291](https://github.com/more-itertools/more-itertools/commit/fb95291e8f9ac590a88b99252eba5488ef984b4c) Issue 869: Add a steps argument to circular_shifts | 5 | Verified |
| [080fb13](https://github.com/more-itertools/more-itertools/commit/080fb1397fc06cb6e0f84a769ef5adec8d47c869) Issue 862: change relative_seek() behaviour | 12 | Changed doctest and failed control |
| [ab72fc8](https://github.com/more-itertools/more-itertools/commit/ab72fc8a4e120678525c3e2b67203c6cea462204) Fix unique_in_window to match described behavior | 3 | Verified |
| [cd0a3a8](https://github.com/more-itertools/more-itertools/commit/cd0a3a87d231033db06a3c222fe893025e398a86) Issue #707: fix ``iterate()`` to enable ``func`` to raise StopIteration | 3 | Invalid edit |
| [9245cd0](https://github.com/more-itertools/more-itertools/commit/9245cd04c043d0d646497934df72549943d5f868) Fix issue 658 for split_after | 4 | Verified |
| [cfea57a](https://github.com/more-itertools/more-itertools/commit/cfea57a30c1c66022975f877d703f80c1e7a0d14) Add `strict` parameter to `is_sorted` for strict ordering check | 1 | Invalid edit |
| [8208096](https://github.com/more-itertools/more-itertools/commit/82080967e4eaf89c448fc033cdb9fdc0ee9bdd2f) Handle empty in zip_broadcast | 4 | Verified |
| [1fd388b](https://github.com/more-itertools/more-itertools/commit/1fd388bc237923e92574ae272cd8c71eab4b886c) Validate running window sizes through the index protocol | 3 | Failed tests |
| [d64a7d6](https://github.com/more-itertools/more-itertools/commit/d64a7d6971bfd31c5719d02f0001e58de85683d1) Raise for negative tail sizes on sized iterables | 7 | Verified |
| [43decdd](https://github.com/more-itertools/more-itertools/commit/43decdd76072519fbf1392fb3d066ad26601c147) Support negative start/stop in iter_index for general iterables | 4 | Verified |
| [de81c47](https://github.com/more-itertools/more-itertools/commit/de81c47f7f7eb642adf9d1dd4a68a6098733a5eb) Issue 821: key argument for all_equal | 6 | Skipped check |
