# Supervised local factory

Use Node 24.24 or a compatible Node version with built-in SQLite and TypeScript stripping, plus Git. Run the CLI from the clean root of the target repository. Use an absolute path to the plugin. The CLI is opt-in and leaves the P1–P4 controls alone.

## Prepare a ticket

Commit canonical `tickets/T-001.md` files following the spec skill. Start with one small low-risk ticket, up to three literal file paths, a failing test and a separate implementation file. Include every dependency. High or unclear risk, protected paths, broad scope and incomplete coverage require human handling outside the factory. The supervisor validates the entire graph before selecting a ready ticket.

Keep the job settings, trusted adapter and M6 runner outside the target repository. Use absolute paths in the settings. For example, save this as `/trusted/job.json` with paths appropriate to the host.

```json
{
  "writer": "/trusted/write.mjs",
  "runner": "/trusted/runner.json",
  "protect": ["tests/fixtures"],
  "limits": {"attempts": 2, "ms": 120000, "input": 40000, "output": 4000, "usd": 0.50}
}
```

Optional `ticket` selects a specific ready ID. The default verification order is `reproducer-T-001, suite, heldout-T-001`, plus `property-T-001` when configured. Other names need an explicit trusted mapping such as `"checks": {"T-001": ["red-one", "all", "hidden-one"]}`. The first two checks must be distinct visible commands. Every remaining check must be held out and hash-pinned. Each protected path must cover tracked fixtures. See [the M6 fixture](bench/m6/fixture.mjs) for the runner format.

### Writer boundary

Supply a trusted Node adapter. No model provider is selected automatically. The supervisor launches the adapter once per attempt, without a shell, using its own directory and a reduced environment. Standard input is a JSON object with `ticket`, `files` (current UTF-8 text or null by declared path), and `remaining` (input, output, USD and milliseconds). Only pass reviewed, non-sensitive source to the adapter. Use an approved provider and enforce the remaining spend and token limits at that provider. Keep provider credentials, trusted runner paths and held-out data away from the model.

Return exactly one JSON object on stdout. The adapter must obtain usage from trusted metering. A model must never supply the usage fields. This example illustrates the output shape with synthetic usage.

```json
{
  "red": {"tests/inc.test.mjs": "import assert from 'node:assert/strict'; import {inc} from '../src/inc.mjs'; assert.equal(inc(2),3)"},
  "green": {"src/inc.mjs": "export const inc = x => x + 1"},
  "usage": {"input": 100, "output": 40, "usd": 0.01}
}
```

Both maps contain complete files. The supervisor creates a test-only red commit followed by a separate implementation commit. Verification runs the reproducer against the red commit and grades the candidate through M6. The writer supplies both proposals in one response. The supervisor does not retry a provider call during recovery. Text only, 256 KiB per file and 1 MiB adapter output. Deletions, symlinks and binary edits need human handling.

## Operate one job

Replace `FACTORY` below with the absolute path to `scripts/factory.mjs`. Replace `ID` and `DIGEST` using CLI output.

```sh
node FACTORY start /trusted/job.json
node FACTORY list
node FACTORY step ID
node FACTORY step ID
node FACTORY status ID
```

1. Start reserves the single slot and prepares a detached Git worktree. The first step invokes the adapter. The second runs independent checks. Inspect the returned status after each command. Exit 1 means failed, exhausted or cancelled. Exit 2 means an invalid request or operational error.
2. On `review`, inspect `change.patch` and `review.json` in the returned directory. Check the failing reason, all grader findings and review items, test quality, held-out coverage, expected behavior, negative case, scope, costs and risks. Treat all child output as untrusted text. Failed grades can also produce evidence. Only a full passing grade can enter review.
3. Only after human review, run `node FACTORY approve ID DIGEST` for the exact reviewed package. This records local acceptance. The CLI has no merge, push, publish or deploy operation. Each requires separate human authorization. A dependent ticket remains blocked until the accepted commit is an ancestor of the target checkout. Squash and cherry-pick can change commit identities and require manual reconciliation.

Use `pause ID`, `resume ID`, `cancel ID` and `recover ID` with the same CLI. Pause and cancellation during a live phase take effect at its next checkpoint. Cancellation takes priority. Already-running work can still incur cost. An idle pause holds the slot. Review also holds it until approval or cancellation. A cancelled job is terminal.

After an interruption, inspect the job, confirm child processes are stopped, then use recover. A live owner blocks recovery. A clean interrupted verification returns to paused, then resume and step rerun verification. Interrupted preparation fails closed. Interrupted writing has unknown cost and blocks more dispatch on that ticket and base. Reconcile usage manually before further work. Retain the journal. The test suite simulates abandoned phase records.

## Storage, accounting and limits

One SQLite journal at `~/.lean-planes/factory/factory.db` serializes jobs sharing that user and home, including across repositories. Detached worktrees, reports and audit records remain local for review. Keep the home private. Use the same supervisor account on one machine. Separate accounts and machines need external coordination. Git worktrees share repository metadata. They provide no OS sandbox. Only use trusted adapters and cooperative projects, or isolate them under a separate account or container. Keep review artifacts until approval and integration have been resolved.

Usage totals include failed attempts on the same repository, base commit and ticket across linked worktrees. The adapter reports the entire attempt's model costs. Local checks must be free of provider calls. Unknown metering blocks progress. Time covers active phases, including setup and recovery accounting. Idle pauses do not consume the clock. Deadlines constrain adapter and check execution, with bookkeeping and process cleanup potentially finishing later. Reaching a cost or token ceiling stops advancement. Accounting can detect an overrun after dispatch but cannot reverse provider spend.

## Offline verification and policy review

Run `node --test bench/m8*.test.mjs` in the plugin repository. The integration suite supplies deterministic adapters and synthetic prices. [Tests](evidence/m8-tests.txt) exercise success, stale inputs, scope, failures, budgets, cancellation and recovery.

Run `node bench/m8-trial.mjs --save` with full Git history to regenerate [the policy trial](evidence/m8-trial.json). The [M5 repository case](evidence/m5-routing.md) motivated a seeded implementation that omits repository identity. The trial adds one collision check after primary acceptance. Both arms keep all original checks. The extra probe catches the omission earlier in the decision sequence, but the existing holdout already rejects it. Keep the baseline. The trial has no live promotion path. Any promotion requires explicit human review, separate measured evidence under the release rule and a reviewed change. Rollback omits the extra probe and retains the original suite.
