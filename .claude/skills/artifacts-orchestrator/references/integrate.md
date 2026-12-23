# Phase 4: integrate

1. If a type was evaluated or validated, document it ("Documenting the result" in `.claude/skills/skill-eval/SKILL.md`): `python3 evals/kpi.py doc`.
2. Run `bash tests/run-structural-tests.sh` and `openspec validate <change-id> --strict`; check every task is ticked, and that each new or evaluated type has its `adopt` in `evals/<type>/RESULTS.md` and shows in the skill's README and the root README table.
3. Summarize: what was built, the verdict per invariant, the skill review's edits (or why none ran), the evaluation or validation, what is not verified, the files changed.
4. On the user's go-ahead, and not before:
   - commit on the topic branch;
   - archive with `openspec-archive-change` as the last commit before merge;
   - `gh issue comment` with the summary and change id, `gh issue close` once merged.

The workspace folder stays until the session closes with `done`.
