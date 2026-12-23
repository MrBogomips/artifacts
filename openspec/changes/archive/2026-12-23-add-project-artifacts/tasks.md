## 1. Types
For each: validator with fixtures (valid, invalid, parity), reference with a complete example, page, metadata, `SKILL.md`, README, sample model, tests.
- [x] 1.1 `risk-board`
- [x] 1.2 `schedule`
- [x] 1.3 `status-report`

## 2. Plugin
- [x] 2.1 Role map rows, READMEs, `AGENTS.md`, manifest 1.1.0, neighbours named in the skills' descriptions
- [x] 2.2 Every new type passes the simulated board; the drawings of the existing types are unchanged

## 3. Checks
- [x] 3.1 Visual review of the three samples, one pass
- [x] 3.2 Code review and skill review
- [x] 3.3 The person validates the sample pages; `evals/<type>/RESULTS.md`; `python3 evals/kpi.py doc`
- [x] 3.4 Structural tests, `openspec validate --all --strict`, archive as the last commit before merge
