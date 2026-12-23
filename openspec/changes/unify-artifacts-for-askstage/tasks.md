## 1. Page (shared/page)
- [x] 1.1 New shell, bar, fitted drawing, side panel, narrow layout
- [x] 1.2 AskStage bridge: ready, state, theme, comments, decision, closed, size
- [x] 1.3 Stable element keys and labels for every type
- [x] 1.4 Browser check of the bridge on a simulated board (`tests/browser/board.py`)

## 2. Skill, assembler, validators, tests
- [x] 2.1 `skills/uml/` with the types of the six skills; references per type; `SKILL.md`; README
- [x] 2.2 Type metadata, `shared/libraries.json`, one-command assembler
- [x] 2.3 `shared/scripts/model_checks.py` used by every validator, messages unchanged
- [x] 2.4 Test helpers in `tests/lib.sh`, tests per type from one loop, tests run in parallel
- [x] 2.5 `kpi.py doc` per type: summaries from the metadata, one Performance table in the UML README

## 3. Renderers (shared/uml, assets)
- [x] 3.1 Copied helpers and the common driver moved to `shared/uml/`
- [x] 3.2 Harmonized words (design D8)
- [x] 3.3 Every fixture's drawing unchanged (`tests/browser/drawings.py compare`)

## 4. Process and docs
- [x] 4.1 Spec deltas; `openspec/config.yaml`, orchestrator, `skill-eval`, `visual-contract` (VC-6), `AGENTS.md`
- [x] 4.2 Manifests 1.0.0, README

## 5. Checks
- [x] 5.1 Visual review (visual-reviewer) and code review
- [x] 5.2 Skill review of `uml` and `erd`
- [x] 5.3 Structural tests and `openspec validate --all --strict`
- [ ] 5.4 Archive as the last commit before merge
