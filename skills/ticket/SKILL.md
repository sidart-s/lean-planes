---
name: ticket
description: Work exactly one ticket from tickets/T-###.md, test first, and finish with evidence. Use at the start of a fresh session when the user names a ticket.
---

# One ticket, test first, evidence at the end

For optional routing preflight, run `node <lean-planes>/scripts/ticket.mjs <ticket.md> adaptive`. Resolve human handoffs before work and retain every required review.

1. Read the ticket and STATE.md (if present). Restate the "Done when" lines in one sentence.
2. Create or switch to branch `t-###` (the ticket's id, lower case). Keep one branch per ticket and retain the experiment and attempt IDs for grading.
3. Write the failing test the ticket names. Run it and confirm it fails for the right reason. Keep that output.
4. Checkpoint 1: if the change is non-trivial, consult the advisor (or lean-planes:opus-reviewer) with a 5-line plan.
5. Make the smallest change that passes. Delegate searches to the lean-planes explorers if they are offered.
6. If the same error appears twice, that's checkpoint 2: consult before trying again.
7. Run every "Done when" command, and the Grade line if the ticket has one (use the current attempt IDs from the session rules or ask for `/lean grader` in compact mode).
8. Checkpoint 3: consult before declaring done.
9. Report: each command, its result, the task-specific check, and anything not verified. Then run the lean-planes:handoff skill if work remains.

Don't widen scope. If the ticket turns out wrong or too big, stop and say what you found.
