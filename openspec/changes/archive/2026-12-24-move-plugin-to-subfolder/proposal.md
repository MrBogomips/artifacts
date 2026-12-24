## Why

The repository root is the plugin, so whoever installs it also receives the tests, the evaluations, the OpenSpec history and the harness. The documentation site, about to join the repository, would add some 5 MB of pictures to every installation.

## What Changes

- The plugin moves to `plugins/artifacts/`: its manifest, `shared/`, `skills/`, its README and its license. An installation receives that folder and nothing else.
- **BREAKING** for whoever installs from the repository's address instead of the marketplace: the root is no longer a plugin. The commands, the skills, the models and the pages do not change.
- The marketplace entry points at the folder. It lives in `MrBogomips/claude-plugins` and is updated right after this change is merged.
- The manifest no longer names the evaluation suite, which stays a development file. `evals/run.sh` measures the plugin as before.
- Plugin 1.5.1.

No exploration and no evaluation: no type and no skill changes.

## Capabilities

### New Capabilities

None.

### Modified Capabilities
- `plugin-package`: the plugin is a folder of the repository, and that folder is all an installation carries

## Reused

The layout and the kind of marketplace entry (`git-subdir`) of `eng-skills`, by the same author.

## Added notation, each drawn with existing roles

None.

## Visual contract

VC-1 to VC-6 are not affected: no style value, renderer or theme changes. Every sample model gives the same page before and after the move, byte for byte.

## Left out

The documentation site, which has its own branch and follows this change. The `site-kit` declaration in the repository's settings: it concerns whoever clones the repository, not whoever installs the plugin.

## Impact

Every path from the root to `shared/`, `skills/` or `.claude-plugin/`: `tests/`, `evals/kpidoc.py`, `evals/run.sh`, `AGENTS.md`, `DoD.md`, `openspec/config.yaml`, the harness under `.claude/`. The root `README.md` becomes the repository's page and points at the plugin's. The entry in `MrBogomips/claude-plugins`.
