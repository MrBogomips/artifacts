# Phase 3b: evaluate

Only when the person asks. Read `.claude/skills/skill-eval/SKILL.md` too. Ask for no cost confirmation.

A type without a testbed gets one first ("Testbed" in `skill-eval`).

1. `bash evals/run.sh <type>`, with `--target-tokens` and `--target-time` when the proposal sets stricter targets. It appends a `Decision: pending` entry to `evals/<type>/RESULTS.md`. Never publish a report.
2. Give the user the report and the paths of both arms' deliverables, with what you saw in them. An `incomplete` report is run once more, then the failed runs are named.
3. Record the user's decision and reason on that `Decision:` line. Never infer it from the classification.
4. `adopt`: Phase 4. `rework`: builder fix round with the report and notes, within the review's two-round cap, then review and evaluate again. `reject` or `pending`: no archive.
