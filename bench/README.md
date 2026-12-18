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
