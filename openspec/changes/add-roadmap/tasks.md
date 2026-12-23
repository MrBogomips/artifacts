## 1. Type
- [ ] 1.1 Validator with fixtures (valid, invalid, parity), reference with a complete example, sample model
- [ ] 1.2 Page: roadmap and list, moving and resizing by pointer, touch and keyboard, undo, panel fields; tests
- [ ] 1.3 `SKILL.md`, README, metadata

## 2. Plugin
- [ ] 2.1 Role map row, READMEs, `AGENTS.md`, manifest 1.2.0, neighbours named in the skills' descriptions
- [ ] 2.2 The type passes the simulated board; the existing types are unchanged

## 3. Checks
- [ ] 3.1 Visual review of the sample, one pass
- [ ] 3.2 Code review and skill review
- [ ] 3.3 The person validates the sample page; `evals/roadmap/RESULTS.md`; `python3 evals/kpi.py doc`
- [ ] 3.4 Structural tests, `openspec validate --all --strict`, archive as the last commit before merge
