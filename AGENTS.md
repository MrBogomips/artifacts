# AGENTS.md

Guidance for working in the artifacts plugin repository.

## Purpose

A Claude Code plugin (`artifacts`): a collection of skills for the optimized production of software engineering and project artifacts (diagrams, boards), produced efficiently and with a coherent visual language across artifact types. Every skill is held to both goals: it makes the artifact cheaper to produce, and its output looks like it belongs with the output of the other skills.

## Product guarantees

Two guarantees bind every change to the plugin:

1. **Visual coherence** among artifacts: one shared visual language, the same role looks the same in every artifact type.
2. **Themable UI with a light/dark switch**: the look is replaceable as a whole, and every theme works in light and in dark. Inside AskStage the board sets the mode.

Their checkable form is the `visual-contract` skill (invariants VC-1 to VC-6). The same guarantees are in `openspec/config.yaml`, which injects them into every OpenSpec artifact: change both together.

The visual design is decided. The role vocabulary and drawing rules (`design.md`) live in the `visual-contract` skill under `references/`; the values live only in the plugin's themes, `plugins/artifacts/shared/themes/default.css` (system fonts, nothing loaded) and `alt.css` (the former default look, a second theme for themability checks, loading its fonts from Google Fonts). Artifact pages are the primary target medium. Changing the principle, the vocabulary or the default values is the user's decision.

## State

Version 1.5.1, seven skills: `erd`, `uml` (thirteen diagram types, listed in its `SKILL.md`), `agile-board`, `risk-board`, `roadmap`, `schedule` and `status-report`. Published at `github.com/MrBogomips/artifacts`, listed in the `mrbogomips` marketplace (`MrBogomips/claude-plugins`), its only marketplace, whose entry points at `plugins/artifacts/`. `plugin.json` is the source of truth for the version.

```
plugins/artifacts/         the plugin, and all an installation receives; besides the folders below, its README.md and LICENSE
  .claude-plugin/          plugin.json
  shared/themes/           the style source: default.css, alt.css
  shared/page/             the page: shell.html, page.css, core.js (measurement, primitives, highlight registry), chrome.js (bar, zoom, view options, panel), board.js (AskStage); loaded only by the types that need them: views.js, edit.js, steps.js, drag.js, save.js, lang-it.js
  shared/scripts/          artifact_page.py (the assembler), model_checks.py (what validators share), project_theme.py, theme_tokens.py, read_back.py (the changes a person made on an editable page, back into its model)
  shared/libraries.json    external libraries, each pinned once by URL and digest
  shared/uml/              graph layout, UML notation and the driver of the graph types
  shared/references/       theme-choice.md, read only when a project has no theme
  skills/<skill>/          SKILL.md, README.md, references/, scripts/<type>_model.py (validator), assets/<type>.js (renderer) and <type>.json (metadata)
tests/                     structural tests and fixtures; tests/browser/ needs Chrome and is run by hand (not shipped)
evals/                     samples, testbeds, results, kpi.py, run.sh, sketch.sh (not shipped)
site/                      the documentation site, English and Italian, with its own pnpm toolchain; how to build it and write a page in site/README.md (not part of the plugin)
.claude/                   the development harness, HISTORY.md (not shipped)
```

Paths that start with `shared/` or `skills/`, in this file and in the specs, are inside `plugins/artifacts/`. Nothing else goes into that folder: every installation receives it whole.

**A type** is one asset file `skills/*/assets/<type>.js` with its metadata, validator, reference and sample. A new UML type is added to the `uml` skill: a row in its table, a reference, a validator on `model_checks.py`, a renderer on the driver in `shared/uml/`, fixtures, a sample in `evals/<type>/sample/`. It touches `shared/page/` only for a new primitive.

**A page** works on its own and as an AskStage question page, with no option: `board.js` turns the board mode on when the parent answers with a `state`. AskStage's page contract is in the plugin `askstage`, `skills/askstage/references/pages.md`. Pages run in an opaque origin: no storage, no network, no dialogs.

External scripts load only from `cdn.jsdelivr.net`, `cdnjs.cloudflare.com` or `unpkg.com`, at an exact version with a digest.

## Commands

```bash
python3 plugins/artifacts/shared/scripts/artifact_page.py <model> [--theme <default|alt|path>] [--out <file>]   # validate and produce a page; the type comes from the file name
bash tests/run-structural-tests.sh                      # every structural test; needs bash, jq, python3
python3 tests/browser/drawings.py save|compare <file>   # did a change alter a drawing? every fixture, with and without the layout library
python3 tests/browser/board.py                          # every type on a simulated AskStage board
openspec list; openspec validate --all --strict
python3 evals/kpi.py doc [--check]                      # the performance tables of the READMEs
(cd site && pnpm build && pnpm check:browser)           # the documentation site and its gates
bash evals/run.sh <type>; bash evals/sketch.sh <cases>  # on request only: real sessions, tens of USD
```

Scripts are macOS (BSD) and Linux compatible: no `grep -P`, no `sed -i`, no `((VAR++))` under `set -e`.

## Harness: artifacts

**Goal:** deliver changes to the plugin that are specified first and keep the visual contract intact, at the lowest cost that does it.

**Entry point, for every prompt in this repo:** invoke the `artifacts-orchestrator` skill before responding. It answers small requests directly and starts agents only when the work warrants it.

- **Spec process:** OpenSpec (2.0.0): proposal, approval, build, archive into `openspec/specs/`.
- **Reviews:** one visual review per change; a skill review only when a `SKILL.md` changes.
- **New type:** gated by the person's validation of a sample page. Exploration sketches and performance evaluation run only when the person asks.
- **Issue tracking:** GitHub Issues (`gh`), `MrBogomips/artifacts`.
- **History of decisions:** `.claude/HISTORY.md`; add a line there for a change to the harness or the design.

## Working documents

- **Authoritative** (committed): `openspec/specs/`, the current behavior of the plugin.
- **In flight** (committed): `openspec/changes/<id>/`. The approved design of a change is its `design.md`.
- **History** (committed): `openspec/changes/archive/`.
- **Evaluation** (committed): `evals/<skill>/` testbeds (prompts and graders), `evals/<skill>/sample/` (the sample model of a derived skill: data only, its pages are produced again and never committed) and `evals/<skill>/RESULTS.md` (sanitized summaries with the user's decisions); `evals/results/` holds raw runs and kept deliverables and is gitignored.
- **Documentation site** (committed): `site/`, written from the skills and checked against the code; published by `.github/workflows/pages.yml` from `main`. It never overrides `openspec/specs/`. A release that changes a type, a command or a look updates its pages, its pictures and the version in `site/src/components/home/text.ts`.
- **Tooling** (committed): `openspec/config.yaml`, edited by hand; `.agents/skills/openspec-*`, linked from `.claude/skills/`, generated by OpenSpec. Never edit the generated skills. `openspec update` regenerates them to match the global profile of whoever runs it; this repository was generated with the `core` profile.
- **Exploration** (gitignored): the cases of a new skill's exploration in `_agents_workspace/explore-<slug>/cases/`, the three runs in `evals/results/sketch-<run-id>/`. The brief, the choice and the hints are recorded on the skill's GitHub issue; the proposal's Exploration section carries them into the change.
- **Scratch** (gitignored): `_agents_workspace/`, the intermediate files of a harness run. Tool defaults such as `docs/superpowers/...` go here instead.

Create, change and archive OpenSpec artifacts only through its own workflow (the `openspec-*` skills and the `openspec` CLI).

## Open decisions

Settle these through an OpenSpec change; none is decided, so do not assume an answer.

- **Relationship with the existing `plantuml` plugin** (in `MrBogomips/claude-code`): it already authors UML, WBS, Gantt, C4 and other diagram types with policy-driven theming and multi-target rendering. This plugin may build on it, depend on it, or replace part of it.
- **Secondary rendering targets**: Artifact pages are the primary medium (decided); which other formats the skills emit (diagram source, standalone SVG, images for documents) is open.

## Reference repositories

The author's other plugin repositories carry conventions worth reusing here. Read them before inventing a layout; record in this file whichever ones this repository adopts.

- `MrBogomips/agentic-harness` (adopted: structural tests under `tests/` run by one `run-structural-tests.sh`): single-plugin layout (`.claude-plugin/plugin.json` plus a one-entry `marketplace.json` pointing at `./`), `skills/*/SKILL.md`, shared knowledge under `shared/` referenced as `${CLAUDE_PLUGIN_ROOT}/shared/...`, version kept in sync between the two manifests, structural tests in `tests/`.
- `MrBogomips/claude-code`: multi-plugin marketplace. Its `CLAUDE.md` lists skill frontmatter semantics that are easy to get wrong, the generic-usage principle (no dependence on the author's paths, global instructions or installed tools), and BSD-compatible shell rules. Its `plantuml/` plugin is the closest prior art for policy-driven visual consistency.

On the author's machine both are checked out as siblings of this repository.

## Git / PR Working Policy
- Worktree usage: disabled
- Worktree location: n/a (topic branch in main checkout)
- Base branch: main
- Recorded on: 2026-11-17
