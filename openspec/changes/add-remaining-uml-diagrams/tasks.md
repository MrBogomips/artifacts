## 1. Types
For each: spec, validator and fixtures (valid, invalid), reference with a complete example, renderer, metadata, sample model.
- [x] 1.1 component
- [x] 1.2 deployment
- [x] 1.3 composite structure
- [x] 1.4 state machine
- [x] 1.5 activity
- [x] 1.6 interaction overview
- [x] 1.7 timing

## 2. Family
- [x] 2.1 `uml` SKILL.md table and description, READMEs, role map columns, manifest
- [x] 2.2 Drawings of the existing types unchanged; every new type passes the simulated board

## 3. Checks
- [x] 3.1 Visual review of the seven samples, one pass
- [x] 3.2 Code review
- [ ] 3.3 The person validates the sample pages; `evals/<type>/RESULTS.md`; `python3 evals/kpi.py doc`
- [ ] 3.4 Structural tests, `openspec validate --all --strict`, archive as the last commit before merge
