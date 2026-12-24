---
name: skill-eval
description: "How the artifacts plugin measures whether an artifact type pays for itself, on the person's request only: the testbed of three cases, the with-and-without comparison of time and tokens, fair cases and mechanical graders, the KPI report, the adopt, rework or reject decision, and the documentation of performance. Use when the person asks to evaluate or re-evaluate a skill or type, to write its testbed, read a report or record the decision, when an approved proposal must state its Effectiveness section, or when documenting an adopted or validated type."
---

# Skill evaluation

An evaluation runs only when the person asks for one, for any artifact type, anchors included. No change runs it on its own: a new type is gated by its visual review and the person's validation of a sample page.

The same prompts run with the plugin and without it; the KPIs are wall-clock time and tokens, with cost beside them. A script computes the numbers, a person judges quality and decides. Requirements: the `skill-evaluation` capability in `openspec/specs/`, or its spec delta while a change is in flight.

`evals/run.sh <type>` runs the testbed and prints the report; `evals/kpi.py` computes it; their headers give the options.

## The testbed

One folder per artifact type, `evals/<type>/<case>/`, in the layout `claude plugin eval` reads: a `prompt.md` (frontmatter and the prompt) and `graders/*.md`, one file per grader. Three cases of rising difficulty:

| Case | Asks for |
|---|---|
| easy | a few elements from a short description |
| medium | a larger artifact from prose, with groups and optional parts |
| complex | an artifact from a structured source (DDL, a spec), with every feature the skill supports, and the distinctions the skill makes named in the prompt |

Every case is tagged with the type's name (`tags: [<type>]`), has `runs: 2`, and is named `<type>-<case>`.

### Fair cases

A case is fair when both arms can produce the deliverable and neither is told how.

- The prompt names the deliverable and where to write it (for example a self-contained HTML page called `erd.html` in the current folder) and the features the artifact must have, as the user would ask for them: notation, groups, a light and dark switch.
- The prompt never mentions the plugin, a skill, a helper script or the page assembler. Whatever the skill brings is what is being measured.
- The prompt does not forbid what the plugin arm needs, such as a CDN script.
- The sandbox of the child sessions has no network and writes only inside its own folder: a deliverable that needs a download cannot be produced by either arm.

Check fairness with the baseline (`evals/run.sh <type> --baseline`), before the build when the request comes before it. Every baseline run must produce its deliverable. A case that no arm can satisfy is broken: revise it and run again.

### Mechanical graders

Graders only check facts, never quality, and never use a model as judge (no `llm` grader).

- `file_exists` on the deliverable. It counts only files the run created.
- One `regex` per expected name, with `target: { source: file, path: <deliverable> }`, case-insensitive, on word boundaries.
- `tool_used` with `tool: Skill` and `arm: with-only`, matching the name of the skill that serves the type (`erd`, or `uml` for every UML type), so a plugin run that never used the skill is flagged.

Looks stay with the visual-reviewer; correctness is the person's call.

## Seeding the testbed

A type with a validated sample starts its complex case from the source of that sample. A type that was explored starts it from the exploration's prompt:

1. Copy `_agents_workspace/explore-<slug>/cases/complex/` to `evals/<type>/complex/`.
2. Write `easy/` and `medium/` from the brief by reducing the complex prompt to a subset of its features, never different ones.
3. Revise all three with the person's hints by the fair-case rules, rename them `<type>-<case>`, add `tags`, set `runs: 2`, add `Skill` back to `allowed_tools` and put the mechanical graders in place of the sketch's one.

The sketches never count as the baseline: `evals/run.sh` measures it on the final prompts.

## Running it

`evals/run.sh <type>` with the defaults: model `claude-opus-5-5`, effort `medium` (passed through `CLAUDE_CODE_EFFORT_LEVEL`, which the child sessions honor), two runs per arm, concurrency two, targets 20% fewer tokens and 20% less time summed over the cases' medians. There is no cost ceiling and no cost confirmation: cost is measured and reported. The report is never published. A proposal may set stricter targets with `--target-tokens` and `--target-time`, never looser ones.

A `--baseline` run records the baseline arm's KPIs and checks that the cases are fair; it is not classified.

## Reading the report

`evals/results/<run-id>/report.md` (also printed) holds the classification, the totals, per case median with minimum and maximum, cost, the mechanical checks per run and the deliverable paths. With two runs per arm the median is the mean of the two, so one unusual run moves it: look at the minimum and maximum before calling a result borderline.

| Classification | Meaning | Next |
|---|---|---|
| `meets target` | both targets met, no case worse on either KPI, every plugin run passed its checks | review the deliverables, then the person decides |
| `below target` | some reduction, not enough or not everywhere; the report names each unmet target, worse case and flagged run | the person decides, most of all when it is borderline |
| `no benefit` | no reduction on either KPI | usually `rework` or `reject` |
| `incomplete` | a run produced no result record | run again once; if it stays incomplete, say which runs failed |

A flagged run is a plugin run that did not use the skill or failed its checks: find out why before anything else.

## Reviewing the deliverables

The numbers do not say whether the pages are right. Open the kept deliverables of both arms for every case (`evals/results/<run-id>/<case>/<arm>-<n>/deliverables/`) and compare: are all entities, keys and relationships there and correct, does the notation mean what it should, does the page work in light and dark. A skill that is cheaper but wrong is not adopted. Give the person the report, the paths to compare and what you saw.

## Recording the decision

The decision is the person's: `adopt`, `rework` or `reject`, with a reason, on the `Decision:` line of the entry in `evals/<type>/RESULTS.md` (it starts as `pending`). An entry holds no absolute path, user name or transcript; raw runs stay in the ignored `evals/results/`. A change whose evaluation was asked for is archived only after `adopt` on an evaluation of its final version.

A type validated instead of evaluated has a `validation` entry whose decision starts `adopt (validated, not measured` (format: the orchestrator's `references/validate.md`). The newest `adopt` entry wins, so a later evaluation replaces "not measured" with figures.

## Documenting the result

The last step of a type's delivery, after `adopt` and before the archive.

- **Where.** `plugins/artifacts/skills/<skill>/README.md` (capabilities, inputs, options, example, requirements, Performance). `plugins/artifacts/skills/uml/README.md` holds one Performance table for all UML types. Never put performance in `SKILL.md`: it loads on every use.
- **Shape.** The README starts with a front block holding a `summary:` line and has the markers `<!-- performance:start -->` and `<!-- performance:end -->`. Nothing between them is written by hand.
- **Data.** Each type's newest `adopt` entry. A measured one has its figures in `evals/<type>/runs/<run-id>.json` (committed), and they stay, with their plugin version, until a new evaluation is adopted. A validated one reads "not measured", with its date and, if named, its anchor.
- **Command.** `python3 evals/kpi.py doc [<type>]` renders the sections and the skills table of the plugin's `README.md`; `--check` writes nothing and names each stale file. `tests/test-docs.sh` runs the check, and `tests/test-derived-samples.sh` checks each validated sample.
