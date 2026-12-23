## Why

The plugin has one artifact for project managers, the agile board. Three more are planned (#41, #42, #43): the project's risks, its schedule with the critical path, and the status report for a sponsor.

## What Changes

Three skills, each one type on the shared page of views, plugin 1.1.0:

- **`risk-board`**: matrix, register and reviews; editable.
- **`schedule`**: Gantt with baseline, milestones, critical path; editable, dates computed again at every change.
- **`status-report`**: summary, detail, sources; read only, reviewed by comments.

Their fields follow the registers and documents of the `pm-skills` plugin, so its data maps without loss. None depends on it.

No exploration and no evaluation, by the person's decision. Each type is gated by the visual review and by the person's validation of its sample page.

## Capabilities

### New Capabilities
- `risk-board-artifact`, `schedule-artifact`, `status-report-artifact`

### Modified Capabilities

None.

## Reused

The page of views, editing, saving and read-back of the agile board, its strip, cards, tables, meters and status marks; the validator helpers; the vocabulary the visual contract already holds for a schedule (bar, mark, milestone).

## Added notation, each drawn with existing roles

| Shape | Type | Roles |
|---|---|---|
| Matrix cell with its level: the ground, the score, one mark per risk with its id | risk board | status colors at the lane mix into the surface, status marks, plain node, data face |
| Target of a response: an open mark joined to the current one | risk board | status mark, line |
| Level (low, medium, high) and health (green, amber, red): disc, triangle, square, always with the word | risk board, status report | the status marks done, risk, late |
| Activity bar with its done part; summary bar of a phase | schedule | group color, bar mix |
| Baseline under a bar | schedule | line |
| Milestone diamond; dependency with head | schedule | node, line, connector |
| Critical path: outline of bars, diamonds and connectors | schedule | mark |

No token role is missing.

## Visual contract

VC-1 to VC-6 hold by reuse: shapes take existing roles, the page is the shared one, on a board the board sets the mode. On the schedule `--mark` is the critical path and the picked element only; today is a line in `--ink`. Each type gets a row in the role map.

## Sample cases

An online shop project, one model per type under `evals/<type>/sample/`, in English, with neutral names, covering every feature of its type. The validators' tests also cover an Italian model.

## Left out

Quantitative risk analysis and issues; resource leveling, people, costs, earned value and `SF` dependencies; a portfolio of projects and live data.

## Impact

`skills/risk-board/`, `skills/schedule/`, `skills/status-report/`, tests, fixtures, `evals/`, role map, READMEs, manifest. The existing types do not change, apart from the agile board's dates in English, written as 16 Oct 2026.
