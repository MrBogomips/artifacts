# Phase 0b: explore

Only when the person asks for an exploration, of a new type or of an anchor. They see what an unassisted session makes of one complex prompt, three times over, and pick the reference. Requirements: the `skill-exploration` capability.

1. **Brief.** Artifact type, who it is for, the sources it starts from, optionally a use case. Do nothing until type and sources are named.
2. **Issue.** File it as in Phase 0 step 1, the brief as its body.
3. **Case.** One case, `complex/`, under `_agents_workspace/explore-<slug>/cases/`, in the testbed layout (`prompt.md` with `name: sketch-complex`, `runs: 3`, `max_turns`, `timeout_seconds` and `allowed_tools` without `Skill`; `graders/file.md`, a `file_exists` grader on the deliverable). The prompt asks for every feature the brief implies, from a structured source where the brief names one, and follows "Fair cases" in `.claude/skills/skill-eval/SKILL.md`.
4. **Sketch.** `evals/sketch.sh _agents_workspace/explore-<slug>/cases`, with no cost confirmation. Deliverables land in `evals/results/sketch-<run-id>/`. A run that is missing or not skill-free is run once more, then reported to the person.
5. **Present.** Open the three deliverables. Give the report (cost, prompt fingerprint) and two lists: features in all three runs, and features in only some, naming which. Ask which run is closest, or none, and any hints. Never recommend a run.
6. **Record** on the issue: the chosen run or none, both lists, the hints. Relative paths only, no names or transcripts; check that no sketch echoes the account's e-mail address before quoting it. Sketches are never committed.
7. **Hand on** to `openspec-propose` with the brief, the prompt, the chosen run's path, the hints and the issue.
