## 1. The move
- [x] 1.1 Produce the page of every sample and fixture model with the current tree, kept outside the repository as the reference
- [x] 1.2 Move `.claude-plugin/`, `shared/` and `skills/` to `plugins/artifacts/` with `git mv`; copy `LICENSE`; manifest 1.5.1 without `experimental.evals`
- [x] 1.3 The plugin's README from the root one, its links valid from the folder; the root README rewritten as the repository's page; every relative link in both resolves

## 2. Tests
- [x] 2.1 `tests/lib.sh`, the shell tests and the programs under `tests/py`, `tests/js`, `tests/browser` take the plugin from `plugins/artifacts/`
- [x] 2.2 Written first and seen failing: no `.claude-plugin/` at the root, no entry in the plugin's folder beyond the five allowed, equal licenses, no marketplace manifest in either place
- [x] 2.3 The folder copied elsewhere produces the same page; `claude plugin validate --strict` runs on the folder itself

## 3. Evaluation tools
- [x] 3.1 `evals/kpidoc.py` reads the skills and writes the table in the plugin's folder; `python3 evals/kpi.py doc --check` passes
- [x] 3.2 `evals/run.sh` stages the plugin with the cases of the type; a test with a stand-in `claude` checks what it is given and that the temporary folder is removed

## 4. Guidance
- [x] 4.1 `AGENTS.md` (layout, commands, state 1.5.1), `DoD.md`, `openspec/config.yaml`, the harness's skills and agents, a line in `.claude/HISTORY.md`; no live file names an old path

## 5. Checks
- [x] 5.1 Every page of 1.1 produced again is identical; `bash tests/run-structural-tests.sh`; `python3 tests/browser/board.py`; `openspec validate --all --strict`

## Workflow follow-up
- Archive as the last commit before merge.
- After the merge, on the person's word: the marketplace entry, then a check of what an installation contains.
- The documentation site's branch takes the new paths and version.
