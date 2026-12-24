# Phase 3a: skill review

For every skill whose `SKILL.md` the change adds or changes (`plugins/artifacts/skills/*`, `.claude/skills/*`, never `openspec-*`), after the visual review or, with nothing to render, after the build, and before any evaluation. Requirements: the `skill-review` capability.

1. One `Agent` call per change, `general-purpose`, `model: opus`, `effort: medium`. Give paths only, not the builder's hand-off or your conclusions:

   > Load the `skill-creator` skill and use only its guidance for reviewing an existing skill. Review `<skill folders>`, which belong to the change `openspec/changes/<change-id>/` (read its proposal and spec deltas) and to the specs in `openspec/specs/`. Focus on context management: what loads on trigger and what on demand, the length of `SKILL.md`, a stated moment to read each reference, deterministic work left to scripts, no repeats between `SKILL.md` and references, the description as a trigger. Apply improvements directly, only to `SKILL.md` and `references/*.md`. Never change behavior a spec sets: leave it and report the conflict. Run no evals, tests, `claude -p` sessions or description-optimization scripts. Write `_agents_workspace/<change-id>/03a_skill_review.md`: per skill, each edit with its reason, what was left alone and why, and any spec conflict.

2. Run `bash tests/run-structural-tests.sh` and `openspec validate <change-id> --strict`. A failure gets one fix from the same subagent; then revert its edits to that file and ask the user.
3. A spec conflict goes to `openspec-update-change`.
4. No `skill-creator` in the session: write `skill review: skipped (skill-creator unavailable)` in the summary.
