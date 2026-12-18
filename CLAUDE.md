# Lean Planes implementation

Read PLAN.md at handover. It owns the roadmap, ticket status and evidence. Check Git status and history before editing. Keep P1–P4 experiments separate from M1–M8 milestones.

Work one ticket at a time. Start with a failing check, implement a thin slice, then run the relevant suite. Preserve the three planes, permissions and independent fixtures. Record verified outcomes and limitations in PLAN.md. Keep failed trials and report cost per verified task. Follow bench/README.md for replays.

## Independent review

From the repository root, stage intended new files and pause edits. For M6 run `bash scripts/codex-review.sh codex/claude-integration` before finalizing. Supply the actual starting branch or commit for later milestones. This calls the authenticated Codex CLI and can consume quota. Review only code approved for sharing with Codex.

Check the exit status and read the findings. A failed command or missing verdict means review is incomplete. REVIEW_COMPLETE signals a response, never approval or proof of coverage. Review binary changes separately. The input is a tracked text diff and base milestone criteria. Read-only mode can still permit local reads. Use a trusted checkout without secrets. Inspect the script before running if it changed.

Reproduce findings, fix confirmed issues and retest. Review does not replace independent grading. Record scope, failures, unresolved findings and measured review cost if available, otherwise mark cost unknown. Never run two writers or recursively invoke agents. Commit and push only as authorized.
