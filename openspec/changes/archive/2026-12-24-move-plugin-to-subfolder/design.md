## Context

See proposal.md for the motivation. Components already reach each other through `${CLAUDE_PLUGIN_ROOT}` or relative to their own file, and the skills' READMEs link the plugin's README as `../../README.md`: a move of the whole tree breaks nothing inside it. What breaks is outside: tests, evaluation tools, guidance.

`claude plugin eval` reads its cases from a folder below the plugin.

## Goals / Non-Goals

**Goals:** an installation without development files; the same pages; the same development commands, run from the repository root.

**Non-Goals:** more than one plugin in the repository; any change to a skill's text.

## Decisions

1. **`plugins/artifacts/`, not `plugin/` or a release branch.** It is the layout of `eng-skills`, already installed through the same marketplace. A release branch holding only the plugin would leave the root as it is, but needs a workflow to build it at every release, and `main` would no longer be what users get.
2. **Two roots in the tests.** `tests/lib.sh` and the test programs keep `ROOT` for the repository and take `PLUGIN` for the folder. Validators name plugin files relative to the plugin, as today; `kpi.py doc` names them from the repository root.
3. **Evaluations stay at the root; `run.sh` stages them.** It copies the plugin and the cases of the requested type into a temporary folder and evaluates that, as `sketch.sh` does with its stub. The alternative, `evals/` inside the plugin, would ship the testbeds. The manifest drops `experimental.evals`, which would name a folder that is not there.
4. **Two READMEs.** The plugin's holds what a user reads, the generated skills table included; `kpi.py doc` writes it there. The root's says what the repository is, how to install the plugin and how to develop it, and links the plugin's. The license is in both places, and a test keeps the copies equal.
5. **History is not rewritten.** Archived changes, `RESULTS.md` files and past lines of `HISTORY.md` keep the paths of their time.

## Token roles

None added or changed.

## Risks / Trade-offs

- [Between the merge and the marketplace update a new installation finds no plugin] → both pull requests are ready before the first is merged, and the marketplace one is merged right after. Installed copies keep working.
- [`run.sh` cannot be tried for real without spending on sessions] → its staging is tested with a stand-in for `claude`; the first real run is still to be made when an evaluation is next asked for.
- [External links to files at the old paths break] → accepted; the root README leads to the new ones.

## Migration Plan

Merge here, then the marketplace entry: `{"source": "git-subdir", "url": "https://github.com/MrBogomips/artifacts.git", "path": "plugins/artifacts"}`. Then an installation from the marketplace is checked for its content. Rollback: revert both.
