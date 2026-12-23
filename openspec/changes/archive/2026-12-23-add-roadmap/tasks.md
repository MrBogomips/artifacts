## 1. Type
- [x] 1.1 Validator with fixtures (valid, invalid, parity), reference with a complete example, sample model
- [x] 1.2 Page: roadmap and list, moving and resizing by pointer, touch and keyboard, undo, panel fields; tests
- [x] 1.3 `SKILL.md`, README, metadata

## 2. Plugin
- [x] 2.1 Role map row, READMEs, `AGENTS.md`, manifest 1.2.0, neighbours named in the skills' descriptions
- [x] 2.2 The type passes the simulated board; the existing types are unchanged

## 3. Checks
- [x] 3.1 Visual review of the sample, one pass
- [x] 3.2 Code review and skill review
- [x] 3.3 The person validates the sample page; `evals/roadmap/RESULTS.md`; `python3 evals/kpi.py doc`
- [x] 3.4 Structural tests, `openspec validate --all --strict`, archive as the last commit before merge
