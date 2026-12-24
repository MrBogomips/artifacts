# Schedule model (`<name>.schedule.json`)

One JSON object. `meta.title` and at least one activity are required. In the shapes below `?` marks an optional field. Ids are short strings of letters, digits, `.`, `_`, `-`, unique within their list. Dates are `YYYY-MM-DD`, from 1990 to 2199. Unknown fields are ignored.

## Fields

| Path | Type | Notes |
|---|---|---|
| `description` | string | a line of text in the Help card (top level, beside `meta`) |
| `meta.title` | string, **required** | page title |
| `meta.project` | string | subtitle |
| `meta.lang` | `it` \| `en` | language of the page; default `it` |
| `meta.statusDate` | date | progress is as of the end of this day |
| `meta.start` | date | first day of the plan; default: the earliest `start` of an activity, else the day after `statusDate`; required when there is neither |
| `meta.notes` | string[] | shown under Info (assumptions, sources) |
| `calendar.workdays` | 1..7[] | working days of the week, 1 Monday .. 7 Sunday; default `[1,2,3,4,5]` |
| `calendar.daysOff` | `(date \| {from, to, name?})[]` | holidays and closures |
| `phases[]` | `{id, name}` | rows of the Gantt are grouped by phase, in this order |
| `activities[]` **required** | see below | at most 500 |
| `baselines[]` | `{id, name, approved, dates}` | `dates`: `{<activity id>: {start, finish}}`; the last one is shown first |

Activity: `{id, name, phase?, duration, predecessors?, start?, deadline?, finish?, progress?, desc?}`

- `duration` **required**: whole working days; `0` is a milestone.
- `predecessors`: `[{id, type?, lag?}]`; `type` is `FS` (default), `SS` or `FF`; `lag` whole working days, negative for a lead. There is no `SF`.
- `progress`: 0 to 100, default 0; a milestone is 0 or 100.
- `start`: with progress 0, "not before" this day; above 0, the actual start (required).
- `finish`: the actual finish, required with progress 100; otherwise ignored.
- `deadline`: the day it has to be finished by. It never moves the activity; it lowers its float.
- `desc`: free text, shown on the activity's card.

A schedule register in Markdown (`SCHEDULE.md`) maps row by row: `Finish` is `deadline` while progress is below 100 and `finish` at 100; a predecessor `A-002 SS+10` is `{"id": "A-002", "type": "SS", "lag": 10}`; each `## Baseline` section is a `baselines[]` entry, its table the `dates`.

## How the dates are computed

The validator and the page compute the same.

- A duration of `d` days works `d` working days. An `FS` successor starts the working day after its predecessor's finish, plus the lag.
- A milestone takes no working time: after an activity it is on that activity's finish day; with "not before" or a status date, it is reached at the end of that day at the earliest. Tied `SS` to an activity, it is on the day that activity starts. The start of an activity in progress is fixed: an `SS` successor does not limit it.
- With a status date nothing not started begins before the next working day, and an activity in progress finishes its remaining work (duration times the share not done, rounded up) from there, whatever its `FS` and `SS` predecessors say.
- Done activities keep their actual dates. Total float is late finish minus early finish in working days: negative when a deadline cannot be met; none for work done.
- Critical: not done, float zero or less. The chains follow the dependencies that drive the dates, at most twenty. Near-critical: float 1 to 5.

## What the page and the validator report

Errors (no page): broken references, repeated ids, a cycle (its activities are named), dates missing for a progress or out of order, values out of range.

Findings (the page is drawn; they are under "To decide"), on work not done unless said:

- a deadline missed, and negative float on work without a deadline of its own;
- a milestone not yet reached that is later than the last baseline (a reached one keeps its variance in the tables);
- an open start: no predecessor and no `start`, except the first activity of the list that has no predecessor, which opens the plan;
- an open end: nothing follows it, except the last milestone (the one with no successor and the latest date);
- work the last baseline has finished by the status date and that is not.

## Editing on the page

`duration`, `progress`, `start` and `deadline` can be changed. A progress above 0 with no actual start takes the computed one; 100 takes the computed finish too. Baselines cannot be changed.

## Example

```json
{
 "meta": {"title": "Office move: schedule", "project": "Office move", "lang": "en", "statusDate": "2026-12-18"},
 "calendar": {"workdays": [1, 2, 3, 4, 5], "daysOff": ["2026-12-08", {"from": "2026-12-24", "to": "2027-01-06", "name": "Closure"}]},
 "phases": [{"id": "prep", "name": "Preparation"}, {"id": "move", "name": "Move"}],
 "activities": [
  {"id": "A-001", "name": "Choose the supplier", "phase": "prep", "duration": 8, "start": "2026-12-01", "finish": "2026-12-11", "progress": 100},
  {"id": "A-002", "name": "Order the furniture", "phase": "prep", "duration": 5, "predecessors": [{"id": "A-001"}], "start": "2026-12-14", "progress": 40},
  {"id": "A-003", "name": "Cabling", "phase": "move", "duration": 6, "predecessors": [{"id": "A-002", "type": "SS", "lag": 2}]},
  {"id": "A-004", "name": "Delivery and assembly", "phase": "move", "duration": 4, "predecessors": [{"id": "A-002", "lag": 10}, {"id": "A-003"}]},
  {"id": "M-001", "name": "Office open", "phase": "move", "duration": 0, "predecessors": [{"id": "A-004"}], "deadline": "2027-01-22"}
 ],
 "baselines": [{"id": "B-01", "name": "Approved plan", "approved": "2026-11-27", "dates": {"M-001": {"start": "2027-01-15", "finish": "2027-01-15"}}}]
}
```
