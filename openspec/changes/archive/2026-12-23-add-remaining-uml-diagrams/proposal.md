## Why

Seven UML 2.5 diagram types are still missing (issues #18, #19, #20, #22, #24, #26, #27, wave plan in #14). With one `uml` skill, a shared driver and shared validators in place, each is a model, a validator and a renderer.

## What Changes

Seven types join the `uml` skill, plugin 1.0.0:

- **Structure:** component, deployment, composite structure.
- **Flow:** state machine, activity, interaction overview.
- **Time:** timing.

No exploration and no evaluation runs, by the person's decision, also for component and state machine, which the plan had as anchors. Each type is gated by the visual review and by the person's validation of its sample page.

## Capabilities

### New Capabilities
- `uml-component-diagram-artifact`, `uml-deployment-diagram-artifact`, `uml-composite-structure-diagram-artifact`, `uml-state-machine-diagram-artifact`, `uml-activity-diagram-artifact`, `uml-interaction-overview-diagram-artifact`, `uml-timing-diagram-artifact`

### Modified Capabilities
- `uml-skill`: the types it serves.

## Reused

The graph layout with nested zones, the driver, the class diagram's node, compartments, stereotype chips and connector ends, the sequence diagram's frames, notes and message ends, the page.

## Added notation, each drawn with existing roles

| Shape | Type | Roles |
|---|---|---|
| Component icon in the band; port square on a border; ball and socket | component, composite structure | node, line, stereotype chip |
| Three-dimensional node, as a container or a leaf | deployment | group color at the outline and band mixes, surface |
| Artifact (document icon) | component, deployment | node, line |
| Collaboration: dashed ellipse | composite structure | node, line, dashed |
| State: rounded node with internal activities; composite state and regions as zones with a dashed separator | state machine | node, zone, line |
| Pseudostates: initial, final, choice, junction, fork and join bar, history, entry and exit point, terminate | state machine, activity, interaction overview | line, node, data face |
| Action, object node, pin, send and accept signal, time event, flow final | activity | node, line |
| Partition (swimlane) | activity | lane header, zone |
| Interaction use and inline interaction as flow nodes | interaction overview | frame, frame tag |
| State timeline, value lane, time axis with ticks, duration and time constraint | timing | line, group, gridline, data face, mark for a violated constraint |

No token role is missing.

## Visual contract

VC-1 to VC-6 hold by reuse: shapes take existing roles, the page is the shared one. Each type gets a column in the role map.

## Sample cases

An online shop drawn seven ways, one model per type, under `evals/<type>/sample/`, covering every notation feature of its type.

## Impact

`skills/uml/`, `shared/uml/` (new notation used by two types or more), `tests/fixtures/`, `evals/`, role map, manifests. The drawings of the existing types do not change.
