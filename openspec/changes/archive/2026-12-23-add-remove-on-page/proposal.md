## Why

On a roadmap a person moves and resizes bars, but has to ask the agent to add or remove one, because the shared editing only changes elements the model already has. A discussion about a roadmap needs both (#47).

## What Changes

- The shared editing (`edit.js`, `read_back.py`) can add and remove elements of the kinds a type declares, with the same undo, Changes tab, saving, copied text, AskStage answer and read-back as any other change.
- `roadmap` uses it for initiatives and milestones. Plugin 1.3.0.

No exploration and no evaluation, by the person's decision.

## Capabilities

### New Capabilities

None.

### Modified Capabilities
- `editable-page`: elements added and removed
- `roadmap-artifact`: initiatives and milestones added and removed on the page

## Reused

The Changes tab, the panel's fields and buttons, the undo steps of the roadmap, the validator that already runs on every read-back.

## Added notation, each drawn with existing roles

None: a new bar is a bar. Buttons are the shared tool buttons.

## Visual contract

VC-1 to VC-6 are not affected: no new shape, role or style.

## Sample case

The roadmap's sample, unchanged.

## Left out

Adding and removing on the agile board, the risk board and the schedule: each needs its own rules (a story's sprint, a risk's required fields, an activity's dependencies). The lanes of a roadmap. Several elements at once.

## Impact

`shared/page/edit.js`, `shared/scripts/read_back.py`, `shared/scripts/artifact_types.py` (metadata), `skills/roadmap/`, tests, `AGENTS.md`, manifest. A type that does not declare it behaves as before.
