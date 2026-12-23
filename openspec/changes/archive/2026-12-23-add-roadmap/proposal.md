## Why

A roadmap is discussed by moving things: later, longer, on another line. `schedule` computes its dates from durations and dependencies, so its bars cannot simply be moved, and the roadmap of `agile-board` follows from its stories. The person asked for a simplified Gantt, easy and interactive (#45).

## What Changes

A new skill, `roadmap`, plugin 1.2.0: initiatives as bars on lanes, milestones, today. The reader drags a bar to move it, drags an edge to lengthen or shorten it, drops it on another lane, and does the same from the keyboard or in the panel's fields. Nothing else moves on its own.

No exploration and no evaluation, by the person's decision. The type is gated by the visual review and by the person's validation of its sample page.

## Capabilities

### New Capabilities
- `roadmap-artifact`

### Modified Capabilities

None.

## Reused

The page of views, editing, saving and read-back; the bar, milestone and time axis as the schedule draws them; status marks; the validator helpers.

## Added notation, each drawn with existing roles

| Shape | Roles |
|---|---|
| Initiative bar with its name and status mark, on its lane | group color, bar mix, status marks |
| Milestone diamond with its name | node, group color |
| Edge handles of a bar, shown on hover, focus and pick | line, mark when in use |
| The dates while dragging, in a tooltip | node, data face |
| Lane the bar would land on | accent at the lane mix |

No token role is missing.

## Visual contract

VC-1 to VC-6 hold by reuse: shapes take existing roles, the page is the shared one, on a board the board sets the mode. `--mark` is the picked or dragged element only; today is a dashed line in `--ink`, as the status date of the schedule. The type gets a row in the role map.

## Sample case

The online shop's year as `evals/roadmap/sample/online-shop.roadmap.json`, in English, with neutral names: five lanes, about sixteen initiatives in every status, overlapping ones in one lane, five milestones on a lane and across all.

## Left out

Dependencies, durations in working days, float, critical path and baselines (`schedule`); people and load (`agile-board`); adding and removing bars on the page, which the shared editing does not do yet.

## Impact

`skills/roadmap/`, tests, fixtures, `evals/roadmap/`, role map, READMEs, manifest, the descriptions of `agile-board` and `schedule`, which name the new neighbour. The pages of the existing types do not change.
