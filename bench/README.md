# Lean Planes replay benchmark

Use a full Git clone with the M1 history, Git, Node 24.22.1 and, for live runs, Claude Code 2.1.337 with an authenticated account. No package install is needed. Run from the repository root.

```sh
node bench/verify.mjs selftest phase
node bench/verify.mjs selftest
node --test bench/protocol.test.mjs
node bench/report.mjs
```

The first command should print `phase fail pass`. It checks the parent of ec119d5 against that fix. The second checks all ten cases. The third tests accounting, repeat criteria and verifier errors. The fourth rebuilds the paired table from the committed measurements and checks input hashes and runtime controls. These commands make no model calls.

### Live replay

```sh
node bench/run.mjs phase stock
node bench/run.mjs phase P1
node bench/run.mjs baseline --local
node bench/run.mjs repeat --local
node bench/run.mjs phases --local
node bench/report.mjs --local
```

Runs without --local print a summary without changing the evidence. With --local the runner appends to ignored bench/local.jsonl, skips existing case/arm/trial triples, and the reporter writes bench/local.md. Start a new checkout for a separate experiment. Use --save only when recording the official evidence. Run writers serially.

Live runs consume Claude usage. A single run has a 120 second timeout and a CLI estimate budget of $0.50. A baseline schedules 20 sessions. The CLI checks the budget between turns, so these are not billing ceilings. Follow [Claude Code's CLI reference](https://code.claude.com/docs/en/cli-reference) and [cost guidance](https://code.claude.com/docs/en/costs). Use a disposable account environment without custom managed hooks or extra plugins.

Each session receives a fresh temporary directory containing only `lib.ts`. Setup reads `hooks/lib.ts` from the pinned parent via Git, omits its erased type import and applies the single specified mutation for seeded cases. The only allowed edit is `lib.ts`. The task requests, revisions and independent pass predicates are in [cases.mjs](cases.mjs). Seven checks exercise bugs fixed in two historical commits. Three inject regressions into the unchanged source shared by 3f65d41 and 87d1a33. This is a correlated pilot across subsystems, not ten independent projects.

The runner never puts history, acceptance predicates or expected fixes in the task directory. Lean variants load only runtime files from 26081c4 outside that directory. A staging change pins the phase and suppresses run-store writes. The harness does not modify an installed plugin. Only built-in Read and Edit are available in restricted mode, with acceptEdits, strict MCP configuration, no persistent session, advisor disabled, low effort and Sonnet 5.5. The CLI includes built-in plugins common to both arms. Task order is fixed and the first arm alternates. Cache state is uncontrolled. Fresh sessions do not guarantee cold caches. See per-run cache counters.

Acceptance runs after Claude exits. A separate Node child with a memory limit, timeout, stripped environment and restricted permissions evaluates the candidate and the held-out predicate. No candidate shell commands run. This is a functional check of the requested behavior, not a typecheck or proof of overall correctness. Node VM and permission controls are defense in depth. Use OS isolation for adversarial inputs. Missing CLI results are ungraded. A failed predicate is a failure and evaluation errors are recorded separately.

### Reading the evidence

The CLI's total cost estimate is the sole cost numerator. Do not add token estimates or interpret it as actual subscription spend. The paired denominator is distinct passing cases per arm. All attempts count, including failed and ungraded work. Missing cost makes the corresponding total unknown. The reported elapsed time covers the CLI call, excluding setup and grading. Calls and tool failures are recorded separately from whole-session retries.

Repeat both sides once for an outcome mismatch, tool error, a cost ratio of at least 1.5, or a latency ratio of at least 2. The thresholds are pilot heuristics. The repeat command reverses the order for each flagged pair. Keep both trials. Repeats are a sensitivity check and must not replace the first pass.

### Phase comparisons

The phases command adds eight sessions on the dashboard and cache cases. P2, P3 and P4 each keep Sonnet fixed. P4-haiku changes only the model to claude-haiku-5-5. The dashboard runs in ascending order, the cache case in reverse. Reuse the first P1 measurement for each. The scope is configuration overhead in a one-file task. The advisor and Agent tool are unavailable by design, so these do not exercise live review, multi-file search or concurrency. Compare each adjacent setting separately. No new default follows from two samples.

### Pilot exclusions

Three excluded permission pilots found Windows short-path edit denials or a dontAsk refusal (stock phase, P1 dashboard twice). A fourth stock dashboard smoke test confirmed that a full temporary path worked. They preceded the paired protocol. No dialogue, private workspace paths, raw tool output or candidate code is published.

## M3 context experiments

Regenerate the reports without making model calls.

```sh
node --test bench/*.test.mjs
node bench/m3-report.mjs
node bench/strategies-report.mjs
node bench/templates-report.mjs
```

For a new live trial use an empty local output directory. These commands consume Claude usage. Each skips completed rows in the same experiment. Use a clean checkout for an independent replication.

```sh
node bench/strategies.mjs --local
node bench/strategies-report.mjs --local
node bench/run.mjs baseline --m3 --local
node bench/run.mjs repeat --m3 --local
node bench/run.mjs phases --m3 --local
node bench/m3-report.mjs --local
node bench/templates.mjs --local
node bench/templates-report.mjs --local
```

The M3 commands use ignored bench/local-m3/ with --local. Omitting it selects the published evidence. The baseline uses 30 sessions, plus three per noisy case and eight M2 phase probes. The session experiment adds ten processes covering twelve user turns. The template experiment adds six sessions. Use the signed-in account only if its usage limits permit the run. An interrupted batch is not evidence of correctness or savings.

### Startup profile

The baseline rotates the starting arm across stock, pinned P1 and compact P1. The compact candidate stages the two modified hook files from this checkout with compact rules selected. All runtime assets stay outside the model workspace. Compare adjacent stock/P1 and P1/compact settings, keeping requests, snapshot hashes, version, model, tools, permissions, effort and budget pinned. Trigger a three-way reverse-order repeat when either pair meets the M2 noise rule. First request counters contain uncached input, cache creation and cache reads in that order. The initial prompt includes the task, so paired differences are more informative than isolated totals.

The component inventory comes from `claude --plugin-dir . plugin details lean-planes`. It estimates skill and agent contributions. The M3 trial includes zero configured MCP servers. The task runner suppresses inherited MCP configuration, so results cannot predict overhead on an installation with MCP servers enabled. Initial prompt size, serialized tool output, and billed tokens use different units. Do not sum them.

### Session strategies and task prompts

The session probes use the [CLI streaming interface](https://code.claude.com/docs/en/cli-reference) to submit discovery, wait for its result and then submit the implementation request in continued mode. The fresh and handoff arms launch a new process for implementation. The handoff is deterministic after discovery names the correct symbol without modifying the file. The continued process has two turns of budget. The session model reads public fixtures only and no conversations are persisted. Warning trials run offline on observed request sizes and synthetic stress traces. A simulated warning does not interrupt the live task.

Templates compare one shared policy plus three task sections against the identical policy and only the applicable section. Task examples cover a historical dashboard regression fixture, a new budget helper and a read-only review of the seeded swarm defect. These probes run without plugin injection so no second policy obscures the comparison. Changing a template changes the prompt hash. Acceptance and snapshot hashes must stay fixed. A functional predicate checks each edit and the review requires location and correction without any file change. The feature check is behavioral and does not replace a TypeScript build.

## M5 policy comparison

Run `node bench/routing.mjs` for live, billable calls with Claude Code 2.1.337, then `node bench/routing-report.mjs --local`. The runner resumes completed case/policy pairs in bench/local-routing.jsonl. Archive that file before a fresh trial. Regenerate committed evidence offline with `node bench/routing-report.mjs` and `node bench/report.mjs --m5`.

Four matched tickets alternate policy order in fresh single-file workspaces. Each arm receives the same pinned P1 writer plugin, model per role, $0.50 allowance, one possible retry and the same independent verifier. Both use separate read-only exploration and advisory sessions when scheduled. The reviewer inspects the resulting file after primary acceptance. A separate holdout runs after the loop and cannot drive retries. A rejected candidate counts as a handoff even when the holdout passes. Misses count accepted candidates failing that extra check. CLI dollar estimates include unsuccessful calls and exclude subscription fees. These four pairs cannot establish general defect rates or isolate cache effects.

The 32-run M2 replay is a separate pinned control. Its P1 through P4 settings are independent of the M5 policy switch.

## M6 verification experiment

```sh
node --test bench/m6*.test.mjs
node bench/m6.mjs          # add --save only to rewrite evidence/m6-runs.jsonl and m6-results.md
```

Both are deterministic and make no model calls. A budget tracker is built as two dependent slices (T-001, then T-002). Thirteen candidates, three honest and ten seeded with a regression, weakened tests, a superficial implementation or fixture tampering, are laid over a red commit in a throwaway Git repository and graded. The trusted configuration and held-out files are generated outside that repository. Compare the grader with primary acceptance alone (reproducer and suite), which is what the M5 loop used. Overhead is grader wall-clock. The defects share an author with the grader, so treat the catch rate as a mechanism check, not a defect-rate estimate. Needs Git and Node 24 or later.

## M7 local retrieval and interface replay

Use a full clone containing `6eb951c`. Install dependencies with `npm ci --prefix scripts/m7 --ignore-scripts`. For the full Node suite also run `npm ci --prefix bench/codec --ignore-scripts`.

```sh
node --test bench/m7.test.mjs
node scripts/m7/replay.mjs --retrieval-only
node scripts/m7/replay.mjs --save
```

The full replay writes [measurements](../evidence/m7.json). The four queries use a fixed subset of the M6 tree, hand-labeled expected file sets, the same inventory and a 24-hit limit. Precision and recall count distinct (query, file) pairs. Build timing includes inventory. Query timing includes the freshness check. The graph arm includes fallback. Results are a pilot on one repository, with no model calls. Tokens measure serialized evidence with cl100k_base. Provider billing and cost per verified task are unknown.

The interface arm reconstructs the [prototype](m7-interface.patch) from local branch `codex/m7-interface-benchmark` at `f1f0fff` using the checked-in patch. It moves the seeded tamper to tests/snapshots, requires a red miss, extends protection in each implementation, then runs all 13 candidates and the M6 grading test suite. File counts and tokens cover full source files read by the scripted policy edit, excluding common setup, discovery and test harness I/O. They cannot predict how much context a model would read.
