# Status report model

`<name>.status.json`: one JSON object, data only. Dates are `YYYY-MM-DD`. Ids are unique in their list (letters, digits, `.`, `_`, `-`). Texts are plain text. Unknown fields are ignored. Every list may be empty or absent: the page then says there is nothing to report.

## Fields

| Field | Required | Holds |
|---|---|---|
| `meta.title` | yes | the report's title |
| `meta.period` | yes | `{from, to}`, the period reported; `to` is the date of the figures |
| `meta.project`, `meta.previous`, `meta.notes` | no | project name; date of the previous report; a list of notes |
| `meta.lang` | no | `it` (default) or `en` |
| `overall` | yes | `{health, reason, trend?}` |
| `summary` | no | at most five lines of text (three to five reads well) |
| `dimensions` | no | `{id, name, health, reason, trend?}`; the usual ids are `schedule`, `scope`, `budget`, `risks` |
| `decisionsNeeded` | no | `{id, text, owner, by, impact?}`; `by` is a date |
| `outcomes` | no | `{id, text, evidence?}` |
| `milestones` | no | `{id, name, plan, forecast, done?, deadline?}`; `deadline` is the date it must not pass |
| `budget` | no | `{unit, total, planned, spent, forecast}`; `planned` is the spend planned to date; absent means not tracked |
| `risks` | no | `{id, title, level, change?, response?}`; `level` is `low`, `medium` or `high` |
| `scopeChanges` | no | `{id, text, state}` |
| `decisionsTaken` | no | `{id, text, date?}` |
| `next` | no | `{id, text}` |
| `sources` | no | `{name, date?, read?, link?}`; `read: false` marks a source that could not be read; `link` is an http(s) URL; names are unique |

- `health`: `green`, `amber`, `red`. Every health needs a `reason`.
- `trend`: `up` (better), `same` (unchanged), `down` (worse).
- A milestone's status on the page: Done; Late when the forecast is after the `deadline`, or the `plan` date is before `meta.period.to` and it is not done; Behind plan when the forecast is later than the plan; otherwise On plan.
- A milestone's variance on the page is in calendar days (this model has no calendar): do not compare it with the working days of a schedule.

## Refused (no page)

A missing required field, the `reason` of a health and the `owner` and `by` of a decision needed included; a value outside its list; an unreal date or a period that ends before it starts; a repeated id or source name; a `link` that is not http(s); more than five summary lines; markup.

## Findings (the page is written, the person decides)

- A health is red and `decisionsNeeded` is empty.
- The overall health is better than the worst dimension.
- The `schedule` dimension is green and a milestone not done has a forecast later than its plan.
- The `budget` dimension is green and the forecast is over the total.

## Keys of the elements

A comment names its element by key: `overall:overall`, `summary:<line number, from 1>`, `decision:<id>`, `dimension:<id>`, `outcome:<id>`, `milestone:<id>`, `budget:budget`, `risk:<id>`, `scope:<id>`, `taken:<id>` (a decision taken), `next:<id>`, `source:<position in the list, from 1>`.

## Example

```json
{
  "meta": {"title": "Booking service: status report", "project": "Booking service", "lang": "en",
           "period": {"from": "2026-12-07", "to": "2026-12-18"}, "previous": "2026-12-04"},
  "overall": {"health": "amber", "trend": "down", "reason": "The calendar integration is a week late."},
  "summary": ["Rooms can be searched and booked on the test environment.",
              "The calendar integration is late.",
              "One decision is needed this week."],
  "dimensions": [
    {"id": "schedule", "name": "Schedule", "health": "amber", "reason": "Calendar integration is a week late."},
    {"id": "scope", "name": "Scope", "health": "green", "trend": "same", "reason": "No change."}
  ],
  "decisionsNeeded": [{"id": "D1", "text": "Release without recurring bookings.", "owner": "Dana", "by": "2026-12-23", "impact": "Keeps the date"}],
  "outcomes": [{"id": "O1", "text": "Booking works end to end.", "evidence": "Test of 16 December"}],
  "milestones": [{"id": "M1", "name": "Beta", "plan": "2027-01-15", "forecast": "2027-01-22"}],
  "budget": {"unit": "EUR", "total": 60000, "planned": 30000, "spent": 28000, "forecast": 59000},
  "risks": [{"id": "R1", "title": "Calendar API changes", "level": "medium", "change": "Unchanged", "response": "Pin the version"}],
  "scopeChanges": [{"id": "C1", "text": "Recurring bookings", "state": "Under evaluation"}],
  "decisionsTaken": [{"id": "T1", "text": "One calendar provider at launch.", "date": "2026-12-09"}],
  "next": [{"id": "N1", "text": "Finish the calendar integration."}],
  "sources": [{"name": "Issue tracker", "date": "2026-12-18", "read": true}, {"name": "Cost ledger", "read": false}]
}
```
