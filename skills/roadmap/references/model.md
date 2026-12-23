# The roadmap model (`<name>.roadmap.json`)

One JSON object: the plan's lanes, the initiatives on them and the milestones. Text is plain text, without
markup. Dates are `YYYY-MM-DD` from 1990 to 2199, and both ends of an initiative are included.

| Field | Required | Meaning |
|---|---|---|
| `meta.title` | yes | Title of the page |
| `meta.project` | no | Shown under the title |
| `meta.lang` | no | `it` (default) or `en`: the language of the page |
| `meta.notes` | no | List of texts shown in the Info panel |
| `meta.today` | no | The day of the dashed line; without it no point to decide on is raised |
| `meta.start`, `meta.end` | no | The period shown; by default the quarters that hold everything. It always grows to hold every date |
| `meta.snap` | no | What a drag snaps to: `day`, `week` (default, Monday to Sunday) or `month` |
| `lanes[]` | yes | `{id, name}`: the rows, in this order |
| `items[]` | yes, may be empty | The initiatives: `{id, name, lane, start, end, status?, owner?, desc?}` |
| `items[].status` | no | `planned` (default), `active`, `done`, `risk`, `late` |
| `milestones[]` | no | `{id, name, date, lane?}`; without `lane` it belongs to the whole plan and sits on a row at the top |

## Rules

- Ids are letters, digits, `.`, `_` and `-`, unique within their list.
- `items[].lane` and `milestones[].lane` name a lane of the model.
- `end` is not before `start`, for an initiative and for the period.

## Points to decide on

The validator warns, and the page lists under "To decide", compared with `meta.today`:

- an initiative that ended before today and is not `done`;
- one that started before today and is still `planned` (and has not ended).

## What the person changes on the page

An initiative's `name`, `lane`, `start`, `end`, `status`; a milestone's `name`, `date`, `lane`. They add and
remove initiatives and milestones; a new one has those fields only, and its id continues the model's series
(after `R-03` comes `R-04`).

## Example

```json
{
  "meta": {"title": "Shop roadmap", "lang": "en", "today": "2026-12-18"},
  "lanes": [{"id": "store", "name": "Storefront"}, {"id": "pay", "name": "Payments"}],
  "items": [
    {"id": "R-01", "name": "Cart and checkout", "lane": "store", "start": "2026-10-19", "end": "2027-01-03", "status": "active", "owner": "Alice"},
    {"id": "R-02", "name": "Payment provider", "lane": "pay", "start": "2026-11-02", "end": "2027-01-10", "status": "late"},
    {"id": "R-03", "name": "Buy now, pay later", "lane": "pay", "start": "2027-04-05", "end": "2027-05-30"}
  ],
  "milestones": [
    {"id": "M1", "name": "Payments certified", "date": "2027-01-22", "lane": "pay"},
    {"id": "M2", "name": "Go live", "date": "2027-02-19"}
  ]
}
```
