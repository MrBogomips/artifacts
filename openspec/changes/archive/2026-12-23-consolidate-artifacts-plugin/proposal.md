## Why

Two sibling plugins, eng-artifacts and pm-artifacts, produce pages from a JSON model with the same theme tokens and two copies of everything around them: page runtime, assembler, themes, tests, workflow. Both are being adapted to AskStage at the same time, which would double the work and let the two drift. Neither is in use yet, so they can become one now at no cost to anyone.

## What Changes

- **BREAKING** The plugin is renamed `artifacts` and its repository `MrBogomips/artifacts`, the only repository for artifacts. No redirect, no migration notes.
- The `agile-board` skill of pm-artifacts moves in and uses this plugin's page, assembler, themes and AskStage review in place of its own.
- The shared page gains an optional editing part, loaded only by a type that asks for it: an edited model, Save on a published page, the edits in the AskStage answer, and one script that reads a changed model back.
- **BREAKING** The recorded theme line becomes `- artifacts theme: <theme>`.
- The repository stops publishing a marketplace of its own: the plugin is listed only in the `mrbogomips` marketplace.
- The plugin ships as 1.0.0, its first version under this name.

Artifact types touched: agile board (moved, reworked). The diagrams change only in the name of the theme line. Shared visual language: no token added or changed.

## Capabilities

### New Capabilities
- `editable-page`: a page whose model the viewer can change, save and hand back.
- `agile-board-artifact`: the agile board and its views.

### Modified Capabilities
- `plugin-package`: name, one marketplace.
- `project-theme`: the recorded line.

## Visual contract

- **VC-1 to VC-4** (one style source, roles, no literal values): the board's own styles use the shared tokens and page components; its private copies are dropped.
- **VC-5** (coherence): the board gets a column in the role map; bar, side panel, tables and comment marks are the shared ones.
- **VC-6** (light and dark): unchanged, the shared toggle, and the board's mode inside AskStage.

## Impact

`.claude-plugin/`, `shared/page/`, `shared/scripts/`, `skills/agile-board/`, tests, README, AGENTS.md. Outside this repository: the `mrbogomips` marketplace entries, the author's site, the mentions of pm-artifacts in pm-skills, the local installation, the retired repository.
