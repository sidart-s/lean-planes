---
name: ticket
description: Work exactly one ticket from tickets/T-###.md, test first, and finish with evidence. Use at the start of a fresh session when the user names a ticket.
---

# One ticket: red, minimal, refactor, independent grade

For optional routing preflight, run `node <lean-planes>/scripts/ticket.mjs <ticket.md> adaptive`. Resolve human handoffs before work and retain every required review.

1. Read the ticket and STATE.md (if present). Restate Expected behavior and Negative case in one sentence. Confirm every ticket in `Depends on` is verified. If not, stop.
2. Create or switch to branch `t-###` (the ticket's id, lower case). Keep one branch per ticket and retain the experiment and attempt IDs for grading.
3. **Red.** Write the failing test the ticket names, covering the expected behavior and the negative case. Run it and confirm it fails for the right reason. Commit it alone as the red commit and note its hash. Do not edit that commit's tests afterwards to make code pass: the grader compares against it.
4. For high-risk or mandatory review, give lean-planes:opus-reviewer a five-line plan and acceptance criteria when offered. Record any unavailable required review as unverified.
5. **Minimal.** Make the smallest change that passes. Delegate searches to the lean-planes explorers if they are offered. Do not special-case values from the visible tests.
6. If the same error appears twice, that's checkpoint 2: consult before trying again.
7. **Refactor.** With everything green, remove duplication and improve names without changing behavior. Rerun the checks after each step.
8. **Grade.** Run the independent grader against the ticket's `Verify` ids. The trusted runner configuration is outside the working tree and holds the commands; use the path the user or harness gives you and never edit or copy it:
   `node <lean-planes>/scripts/grade.mjs --config <runner.json> --base <slice base> --red <red commit> --reproducer reproducer-T-### --suite suite --heldout heldout-T-###,property-T-### --protect <fixture dirs> --prove-red --experiment-id <experiment-id> --attempt-id <attempt-id>`
   Exit 0 is a pass, and the result is recorded for `/lean report` under the same IDs as `grade.ps1` (get them from `/lean status`). It checks that the reproducer failed on the red commit and passes now, the suite is green, held-out scenarios and property tests pass, no test was removed, skipped, made trivial or deleted, and protected fixtures are unchanged. A held-out failure reports only that it failed. Do not try to read or infer the scenarios: fix the behavior the ticket describes. The older `scripts/grade.ps1` still works for tickets without a runner configuration.
9. For high-risk or mandatory review, request a final read-only review against the changed files and grade. Verify citations and retest any fixes. Hand off if required approval is missing.
10. Report: each command, its result, the grader's checks, every review item it printed (these need a person), and anything not verified. Then run the lean-planes:handoff skill if work remains.

Don't widen scope. If the ticket turns out wrong or too big, stop and say what you found.
