## 1. Types
For each: validator with fixtures (valid, invalid, parity), reference with a complete example, page, metadata, `SKILL.md`, README, sample model, tests.
- [ ] 1.1 `risk-board`
- [ ] 1.2 `schedule`
- [ ] 1.3 `status-report`

## 2. Plugin
- [ ] 2.1 Role map rows, READMEs, `AGENTS.md`, manifest 1.1.0, neighbours named in the skills' descriptions
- [ ] 2.2 Every new type passes the simulated board; the drawings of the existing types are unchanged

## 3. Checks
- [ ] 3.1 Visual review of the three samples, one pass
- [ ] 3.2 Code review and skill review
- [ ] 3.3 The person validates the sample pages; `evals/<type>/RESULTS.md`; `python3 evals/kpi.py doc`
- [ ] 3.4 Structural tests, `openspec validate --all --strict`, archive as the last commit before merge
