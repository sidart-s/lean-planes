# Supervised local factory

Use Node 24.24 or a compatible Node version with built-in SQLite and TypeScript stripping, plus Git. Run the CLI from the clean root of the target repository. Use an absolute path to the plugin. The CLI is opt-in and leaves the P1–P4 controls alone.

## Submit a supported message (experimental)

Import `submit` from `scripts/message.mjs` and call `submit(root, home, configPath, {id, message})` from a trusted controller. Keep the same external factory home across retries. Only the request ID and message come from the caller. Use an offline writer for verification. See [the offline fixture](tests/message-factory.test.mjs) for a complete example.

Extend the external job settings below with an `allowed` array of exact filenames and an `intents` object keyed by supported phrases. Each entry supplies `files`, `expected`, `negative` and `risk`. Optional `requires` lists other phrases in the same message. An unresolved `decision` supplies `options`, `recommendation` and `impact`. Use one phrase per line. Set a unique `ticket` such as `T-002` on each intent to keep runner checks stable across requests. Otherwise IDs follow line order. Unknown phrases are blocked. Never derive this catalog from target repository text.

Each executable intent also requires `red`, a map from each declared test path to its complete trusted test source. Include both test and source paths in `files`. Keep fixtures outside that scope. The controller snapshots the design for all unpaused slices before the first dispatch. Changing that snapshot requires a new request ID. Older experimental catalogs need this field. The ticket-only M8 protocol below is unchanged.

The message writer receives a ticket containing only `id`, `expected`, `negative` and editable source paths in `files`, alongside source contents and remaining allowance. Return only `green` and `usage`. The controller applies the frozen test to the base and the source fix on top. Configure trusted checks as `node --test <file-or-glob>`. The grader selects TAP, requires a failing assertion on the test-only commit and rejects missing, empty, skipped, cancelled or incomplete results. Held-out output stays private. Inspect the red reason and verify that the checks capture the request. TAP summaries are evidence from trusted runners, with no OS isolation until M16.

Set `requireReview: true` in an external intent to require independent approval. The trusted supervisor authenticates the reviewer separately and supplies the verdict when a human approves through the factory API. Use `controller.act(job.id, 'approve', job.digest, verdict)`. The verdict contains the review `digest`, `decision: 'approve'` and a nonempty `citations` array. Each citation gives a changed source `path`, one-based `line` and exact nonblank line `text`. A missing required verdict or invalid submission leaves the job in review and records the reason in its audit trail. Confirm the returned status is `accepted`. A citation confirms line contents only. The CLI cannot supply a required reviewer verdict.

The controller prepares, writes and verifies one ready ticket, stopping at review or an earlier interruption. Generated tickets stay out of the target repository. The journal and review package include the request. All slices share one budget, including attempts. Allow at least one attempt per intended slice.

After human approval through M8 and integration of that exact commit into the clean target branch, pass the accepted job ID as the fifth argument. Keep the request and trusted settings unchanged.

```js
const current = submit(root, home, configPath, request)
if (current.status === 'accepted') {
  const next = submit(root, home, configPath, request, current.id)
  console.log(next.status)
}
```

An ordinary replay returns the latest job. A repeated continuation with an older job ID returns the latest job without dispatch. The current accepted ID yields the next eligible review, a blocked reason or `complete` after the last integrated slice. Approval alone cannot advance the graph. A squash or cherry-pick that drops the approved commit from history will block continuation. The controller never integrates commits. Paused work uses the existing M8 controls. Resolve outstanding decisions under a separately reviewed specification and budget. An existing request ID cannot be repurposed.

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

## M18 offline concurrency pilot

The normal supervisor stays serial. The separate [pilot API](scripts/m18/native.mjs) exercises bounded scheduling on disposable Linux worktrees. It returns `review` or `blocked` and has no approval or integration command. Use a dedicated test repository and private external home. The pilot lease coordinates callers using that home only. It does not coordinate with the normal factory database. Never run both against the same live checkout.

The [native fixture](tests/m18-linux.test.mjs) demonstrates `pilot(settings, signal)`. Specify a clean root, full base revision, existing external home, trusted writer and runner, protected paths, exact test snapshot, offline time limit in ms, aggregate limits and trusted tickets. Width defaults to one. Widths two through eight are experimental. Each ticket declares dependencies, editable paths, generated outputs, shared contracts, resource IDs and a single-attempt allowance. Use existing tracked low-risk source files, explicit visible expectations and a negative case. Supply a visible check followed by pinned held-out checks and a separate suite. The M16 worker requirements apply.

The adapter receives the ticket ID, expectations, editable source and remaining allowance. Return `green` and `usage`, or `retry: true` and usage for a fresh reservation. Retries consume the shared attempt allowance. Cancellation stops new work and waits for outstanding receipts. An uncertain receipt or interruption leaves the batch lease for reconciliation. Inspect the private JSONL log and retained worktrees before cleanup. Successful sibling worktrees remain detached, while the disposable combined worktree is removed after checks. Partial Git setup or cleanup failures can require manual inspection.

This experiment uses pre-existing independent tests. It does not replace M15's red proof or authorize unattended acceptance. See [comparison results](bench/m18/RESULTS.md).

## Experimental ticket routing

Use `node scripts/ticket.mjs ticket.md auto` for a read-only plan. The default is still fixed. The M5 ticket API accepts `runTicket(text, {policy:'auto', signals, evidence}, host)`. This is separate from message dispatch and does not change human approval, isolation or phase selection. A live host can spend money. Use [the offline replay](bench/m17/RESULTS.md) for testing.

The supervisor can supply `search`, `requireReview`, `ambiguous`, `conflict`, `exhausted`, `unknownUsage` and `invalid` as boolean signals, plus a nonnegative count of prior `failures`. Keep these outside ticket text. The result includes the plan, escalation reason, per-call model and usage, and a total covering unsuccessful calls. Missing usage makes the total unknown. A verified ticket still needs the applicable supervised acceptance process.

Optional evidence takes a map of authorized relative paths to source strings in `files`, literal search terms in `required`, and `mode` set to `scoped` or `full`. A trusted `discover(missing)` callback may return one fresh, authorized replacement snapshot. Never supply secrets or held-out checks. The standalone `retrieve` helper also accepts its previous session-local index. Only selected source text is added to the writer prompt. This changes prompt contents and does not restrict filesystem access.

## Native offline worker and restart recovery

For an experimental message job, put `"worker": {"profile": "linux-offline", "files": ["package.json", "tests/smoke.test.mjs"]}` in the trusted external catalog. Supply the exact additional tracked files needed by the suite and all executable slices. The current ticket's files are automatic. Include every tracked test. The same inputs must exist on the failing-test commit and the fixed candidate. The profile is intended for self-contained Node bug fixes. Suites that need protected fixtures directly must use a separately designed trusted check. The worker cannot read protected paths. A missing profile preserves the existing cooperative, unsandboxed mode. An invalid or unavailable configured profile never retries outside the worker. The ticket-only CLI does not implement this profile.

Use a dedicated non-root account on merged-/usr Linux, a trusted standalone Node 24 binary, `/usr/bin/prlimit`, and unprivileged `/usr/bin/bwrap` with user namespaces, `--disable-userns` and sized tmpfs support. Keep host runtime libraries free of private data. The worker mounts those libraries and the Node executable. It receives a private process and network namespace, a fresh environment, private temporary storage and no repository mount. The writer gets a standalone adapter and visible JSON on stdin. Each check gets a fresh read-only snapshot of allowed regular files. A held-out check also receives its own pinned standalone script. Only the Node TAP invocation described above is supported. Host Git, configuration, runner definitions and supervisor storage remain trusted.

The launcher limits CPU time, file size, descriptors, data space, V8 heap and processes. Process count applies per user. These limits do not provide a job-wide memory or CPU quota. Keep the profile experimental pending native denial tests. A snapshot left behind after abrupt supervisor termination may require inspection in the supervisor's private temporary directory.

Inspect `status` for the job's `journal`. Each phase records its attempt ID, PID and start time, reservation, prior totals and result. Approval and its journal entry commit in one SQLite transaction. After a crash use `recover` only for a dead owner. A live or reused PID blocks takeover. Inspect paused work before `resume`. Preparation can reuse an intact matching worktree or create a missing one. Verification resumes from the pinned written candidate. A second interruption of either phase fails closed. Cancellation takes precedence. An uncommitted approval remains in review and must be revalidated.

When a writer's spend is unknown, preserve the journal and review provider records. The supervisor blocks new dispatches for that repository in the same factory home, including different request IDs. There is no automatic reconciliation or estimate. A recorded reservation is an upper bound on the authorized dispatch, not a charge.

On the dedicated Linux test host run `LEAN_M16_REQUIRED=1 node --test tests/worker*.test.mjs tests/snapshot.test.mjs tests/journal.test.mjs bench/m8.test.mjs`. The flag enables live denial probes and deliberate child-supervisor exits at SQLite commit boundaries.

### Reading a message review

New message jobs include an observation in `review.json`. The controller compares the trusted slice with actual Git paths and records a prediction, risk reasons, an empty grant list and a binding to the request, ticket, base, head, patch, policy version and verification evidence. Bump the policy version when changing either the classifier or the table. Approval recomputes the observation after the existing worktree and digest checks. Older packages retain their original supervised checks.

| Prediction | Interpretation |
|---|---|
| eligible | Hypothetical local eligibility only. Human approval remains mandatory. |
| review | Obtain independent review for complexity, retries or unresolved grader items. |
| checkpoint | Resolve uncertainty, missing evidence or budget constraints. |
| blocked | Checks failed or the change exceeded scope. |
| decision | Resolve a consequential choice or sensitive change before proceeding. |
| authorization | A separate action requires explicit permission for its destination. |

The normal grader flags the reason for the red test for human review. An ordinary edit can therefore predict review. Declare semantic risks in the trusted catalog, including breaking contracts and destructive operations. The path classifier cannot infer those reliably from source contents. Local approval never merges, publishes, deploys or authorizes spending.


### Observation rollback

In the trusted external message configuration, set `"acceptanceMode": "supervised"` to omit predictions for new jobs. Omit the field or set it to `"observe"` to record advisory predictions. Both modes require explicit approval. Changes apply at job creation. Reuse the original supervisor home and request ID to reopen a pending job. Its sealed evidence, review requirements and journal remain in force. Do not edit stored reports or resubmit with a new ID.
