---
name: artifacts-orchestrator
description: "Entry point for all work in the artifacts plugin repository: invoke before responding to any request here. Coordinates OpenSpec, the artifact-builder and the visual-reviewer to deliver a change with the visual contract intact. Use for: add or change an artifact skill or type (WBS, UML, any diagram), the shared visual language, tokens, a theme, light or dark mode, the manifest or the tests; audit visual coherence; validate a sample page; and, on request, explore a new type or evaluate a skill. Also for follow-ups: continue the change, re-run, run the review again, fix the findings, record the decision, archive the change."
---

# Artifacts orchestrator

Delivers one change at a time: specified with OpenSpec, built by `artifact-builder`, checked by `visual-reviewer`, archived when it passes.

This file loads on every prompt: triage first (Phase 0), and read a `references/` file only when the step that names it is reached. `AGENTS.md` is already in context; the agents load `visual-contract` themselves; the `openspec-*` workflows apply `openspec/config.yaml`. Read `openspec/specs/` only when a step leaves a question open.

## Size the work

- A fix or a small change: do it directly, no builder.
- A build or a large fix round: `artifact-builder`, which runs on Sonnet.
- Reviews run on Opus at `medium` effort; pass `effort: high` only when the change adds notation or layout.

## Agents

Each is one foreground `Agent` call; they exchange files under `_agents_workspace/<change-id>/` (gitignored; an audit uses `audit-<YYYYMMDD>/`).

| Agent | subagent_type | Writes |
|-------|---------------|--------|
| builder | `artifact-builder` | working tree, `02_builder_handoff.md` |
| visual reviewer | `visual-reviewer` | `03_reviewer_report.md`, `renders/` |
| skill reviewer | `general-purpose`, `model: opus` | the skill's text, `03a_skill_review.md` |

OpenSpec owns the what (`openspec/changes/<id>/`, task checkboxes included), GitHub Issues the work item, the user every decision in `evals/<type>/RESULTS.md`. Read them in place: no copies, no status file of your own. Never rewrite prose a person wrote in a proposal or an issue.

## Phase 0: intake and triage

- **Question or look, or outside the plugin**: answer and stop.
- **A change that keeps the specified behavior** (typo, formatting, version bump, a fix restoring a spec): make it directly, no OpenSpec change; if it affects appearance, run Phase 3.
- **Audit request** ("check dark mode"): brief with the scope, Phase 3 alone, report.
- **A change of observable behavior**: continue. Phase 0b only if the person asks for an exploration.

1. **Work item.** With a remote (`git remote get-url origin`), find the issue (`gh issue list --state open`) or tell the user the title and `gh issue create`. Otherwise say in the summary that there is no tracker.
2. **Spec.** `openspec list --json`; if no change covers the request, invoke `openspec-propose` with the goal, the types affected, the constraints, the issue number and the need to address VC-1 to VC-6. Present the proposal and **pause** for approval; revise with `openspec-update-change`.
3. **Resume.** No workspace folder: Phase 1. Folder present and a partial request ("run the review again"): that phase only, with the existing files. Change revised since: move the folder to `_agents_workspace/archive/<change-id>-<timestamp>/` and go to Phase 1.

## Phases

**0b. Explore** (only when the person asks, any type): `references/explore.md`.

**1. Prepare.** On `main`, create `feature/<change-id>` or `fix/<change-id>`. `openspec validate <change-id> --strict` (invalid: back to the spec process). Write `01_brief.md`: change id, issue, paths to read (not copies), types affected, and one type the change does not touch.

**2. Build.** Dispatch the builder with the brief. A blocked task or missing decision goes to the user; a contradiction in the change goes to `openspec-update-change`, then Phase 1.

**3. Visual review.** One per change, however many types it holds. Dispatch with the brief and the hand-off, then read the verdict:
- `pass`: go on;
- `fail`: fix round with the report, then review again; keep the old report as `03_reviewer_report.round<N>.md`. Two rounds at most, then stop with the open findings;
- `incomplete`: tell the user what is not verified and which tool is missing; go on only if they accept, and record the gap.

**3a. Skill review**, only when the change adds or changes a `SKILL.md` (never `openspec-*`): `references/skill-review.md`.

**3b. Evaluate**, only when the person asks: `references/evaluate.md`. No change runs it on its own.

**3c. Validate**, each new type that is not evaluated: the person opens its sample pages and accepts or asks for a fix. `references/validate.md`.

**4. Integrate.** Only when every required `adopt` is recorded and the review passed; commit and archive only on the user's go-ahead. `references/integrate.md`.

## When things fail

- An agent fails or returns nothing: retry once, then stop and report.
- The builder disputes a finding: put both positions, with evidence, to the user.
- The reviewer cannot render: verdict `incomplete`.
- `rework` with the two fix rounds spent, `reject`, `pending`, or an open `fail`: no archive.
- `gh` fails: go on, and say what was not written to the issue.
