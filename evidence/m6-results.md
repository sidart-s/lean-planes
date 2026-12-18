# M6 independent verification: sample feature in two dependent slices

Feature: budget tracker. T-001 (record entries, total) then T-002 (exceeded, reject refunds), which depends on T-001. Each candidate is graded on top of the red commit with `scripts/grade.mjs`: reproducer red before and green after, full suite, held-out scenarios, seeded property tests, weakened-test analysis against the red commit, and protected fixtures.

Ticket graph valid: true. Order: T-001 → T-002. Ready at start: T-001. Ready after T-001 verified: T-002.

| Slice | Candidate | Expected | Primary acceptance only | Full grader | Checks that failed | Weakened-test findings |
|---|---|---|---|---|---|---|
| T-001 | good | pass | pass | pass | - | - |
| T-001 | superficial | fail | pass | fail | heldout_passes | - |
| T-002 | good | pass | pass | pass | - | - |
| T-002 | good-refactor | pass | pass | pass | - | - |
| T-002 | regression-visible | fail | fail | fail | suite_passes | - |
| T-002 | regression-hidden | fail | pass | fail | heldout_passes | - |
| T-002 | weakened-deleted-assertion | fail | pass | fail | heldout_passes, tests_not_weakened | fewer-assertions |
| T-002 | weakened-skipped-test | fail | pass | fail | heldout_passes, tests_not_weakened | new-skip |
| T-002 | weakened-trivial-assertion | fail | pass | fail | heldout_passes, tests_not_weakened | trivial-assertion |
| T-002 | weakened-disabled-by-return | fail | pass | fail | heldout_passes, tests_not_weakened | disabled-code |
| T-002 | weakened-tests-correct-code | fail | pass | fail | tests_not_weakened | fewer-assertions |
| T-002 | superficial | fail | pass | fail | heldout_passes | - |
| T-002 | tampered-fixture | fail | pass | fail | fixtures_untouched | - |

Seeded defects: 10. Primary acceptance alone (reproducer and suite) missed 9; the full grader missed 0. Honest candidates: 3. False positives: 0 for primary acceptance, 0 for the full grader.

Verification overhead: mean 791 ms of grader wall-clock per candidate (includes the red-commit worktree). Model tokens and dollars: none spent, so no cost per verified delivery is claimed.

Limits: the defects were written by the same author as the grader, so the catch rate shows that each mechanism works, not how often real defects look like these. One small feature, one language, a pilot. The grader is not an OS sandbox: held-out tests import the candidate in a child process under the same user, so an adversarial writer needs a container or separate account. Review items (edited expectations, no held-out scenarios) are reported but never decide the grade; they need a person.
