## 1. Name and package
- [x] 1.1 `artifacts` in plugin.json, README, AGENTS.md, openspec/config.yaml, harness, theme line and its tests; `.claude-plugin/marketplace.json` removed with its checks; version 1.0.0
## 2. Views and editing in the page
- [x] 2.0 Views in place of a drawing, panel tabs, picking by key, answer contribution, redraw, words in two languages, fixed ids (design, "What the shared page gains"); diagram drawings unchanged
- [x] 2.1 Edit, Save, copy and answer with edits, in files loaded by the type's metadata; words in two languages
- [x] 2.2 Read-back script with tests, in place of `extract_model.py`
## 3. Agile board
- [x] 3.1 Skill, reference, validator, renderer, sample and tests moved onto the shared page (tracked files only)
- [x] 3.2 Column in the role map
## 4. Checks
- [x] 4.1 Simulated AskStage board, standalone page and saved page of the sample
- [x] 4.2 Visual review, skill review of `agile-board`, code review; the person validates the sample page
- [x] 4.3 Structural tests, `openspec validate --all --strict`, archive as the last commit before merge
## 5. After the merge, on the person's go-ahead
- [ ] 5.1 Repository renamed `artifacts` (pm-artifacts is archived and off the marketplace since 2026-12-23, on the person's request)
- [ ] 5.2 One entry in the `mrbogomips` marketplace, one card on the site, pm-skills mentions updated
- [ ] 5.3 Local installation: old plugin removed, `artifacts` installed and tried in an AskStage session
