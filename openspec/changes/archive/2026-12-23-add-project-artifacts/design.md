## Shared by the three

- One JSON model per page: `<name>.risks.json`, `<name>.schedule.json`, `<name>.status.json`. `meta` holds `title` (required), `project`, `lang` (`it` or `en`; default `it`), `notes`, as in the agile board. Ids are unique in their list; dates are `YYYY-MM-DD`; unknown fields are ignored; markup is refused.
- `validate(model)` gives the errors (no page), `warnings(model)` the findings to decide on. The page computes the same findings again from the edited model and lists them under "To decide", each with a link to its element.
- A finding, a level, a date is computed by one function per language (Python for the validator, JavaScript for the page). Where both compute the same thing, one set of cases under `tests/fixtures/<type>/parity/` holds model and expected result, and both test suites run it.
- Levels and health are never a color alone: mark shape and word.
- The three pages and the agile board write dates with one shared function, `A.date`; a held board answer may carry texts up to 2000 characters (it was 200), for a risk's response.
- Pages have the panel tabs To decide (with findings), Changes (editable types), Info (`project`, `notes`), Comments, Help.

## Risk board

Model: `meta` with `date` (the day the register describes; overdue is before it), `scale` (highest value, 3 to 10, default 5), `levels` (`{medium, high}`: lowest score of each level; default 0.3 and 0.6 of the highest score, rounded up); `categories` (optional ids and names); `risks` of `{id, type, risk, title?, category?, probability, impact, targetProbability?, targetImpact?, strategy?, response?, owner?, status, raised?, review?}`. `title` is the short name for the matrix and the lists, `risk` the full statement.

- Strategies: threats `avoid, mitigate, transfer, accept, escalate`; opportunities `exploit, enhance, share, accept, escalate`.
- Matrix: a target shows as an open mark joined to the current one, for the picked risk or, with the Targets toggle, for all; probability upward, impact to the right, two matrices when there are opportunities (theirs reads high as good, so its level marks are neutral: the word only). A closed risk is not on the matrix. The matrix follows the filters.
- Editable: `probability, impact, targetProbability, targetImpact, strategy, response, owner, status, review`. `response` and `owner` are text fields: they change the model when the field is left, not at each key.
- Findings: high open threat with no response or no owner; review overdue; strategy missing on an open risk; target no better than the current score (lower for a threat, higher for an opportunity); `accept` on a high threat; a status `occurred` with no response. A strategy that does not fit the type is an error in the model, and the page offers only the ones that fit.

## Schedule

Model: `meta` with `statusDate`, `start`; `calendar` (`{workdays: [1..7], default 1 to 5, daysOff: [dates or {from, to, name}]}`); `phases` (ids and names, optional); `activities` of `{id, name, phase?, duration, predecessors?: [{id, type?: FS|SS|FF, lag?}], start?, deadline?, finish?, progress?, desc?}`, duration in working days, 0 a milestone; `baselines` of `{id, name, approved, dates: {<activity id>: {start, finish}}}`, the last one shown first and selectable.

Dates, as in the schedule register of `pm-skills`:

- progress 100: `start` and `finish` are the actual dates, required;
- progress 1 to 99: `start` is the actual start, required; the remaining work, the duration times the share not done, rounded up, starts the day after the status date;
- progress 0: `start` is "not before"; with a status date nothing starts before the day after it;
- forward and backward pass over working days; total float is late finish minus early finish, in working days, negative when a deadline cannot be met; an activity done has no float;
- a milestone not reached yet is never dated on or before the status date; chains follow the dependencies that drive the early dates;
- critical: not done, with float zero or less; every driving chain is listed, at most twenty; near-critical is a float of one to five days.

The pass is one module on each side, `assets/schedule-cpm.js` and `scripts/schedule_cpm.py`, tied by the parity cases (each dependency type, lag and lead, days off, constraint, deadline missed, status date, milestones, parallel critical chains). A cycle, an unknown predecessor or a self-dependency is an error.

- Gantt: rows by phase in the model's order; a phase row with its summary bar; the time scale in days, weeks or months chosen by the plan's length, with a control to change it; days off shaded when the scale is in days or weeks; the names column stays while the time scrolls. Dependencies are drawn as orthogonal connectors with a head, from the shared primitives, by the shortest usual route and behind the bars of the rows between; unrelated dependencies never share a stretch, and no route leaves the span of its two activities; the switches Dependencies, Baseline and "Critical only". Picking an activity highlights its predecessors and successors.
- Milestones: table with baseline, forecast or actual, deadline, variance in working days, status mark.
- Critical path: the chains, then a table of all activities with early and late dates, float, variance.
- Editable: `duration, progress, start, deadline`. Setting a progress whose dates are missing takes the computed start (and finish) as the actual ones, in the same edit; `finish` is editable for that reason only.
- Findings: negative float; milestone not reached yet and later than its baseline; open end (no successor and not the last milestone) or open start (no predecessor and no start, unless it opens the plan); an activity that by its baseline should be finished at the status date and is not.

## Status report

Model: `meta` with `period` (`{from, to}`), `previous` (date of the previous report); `overall` `{health, reason, trend?}`; `summary` (three to five lines of text, a list); `dimensions` of `{id, name, health, reason, trend?}` where the usual ids are `schedule`, `scope`, `budget`, `risks`; `decisionsNeeded` of `{id, text, owner, by, impact?}`; `outcomes` of `{id, text, evidence?}`; `milestones` of `{id, name, plan, forecast, deadline?, done?}`; `budget` `{unit, total, planned, spent, forecast}` or absent (the page says it is not tracked); `risks` of `{id, title, level, change?, response?}`; `scopeChanges` of `{id, text, state}`; `decisionsTaken` of `{id, text, date?}`; `next` of `{id, text}`; `sources` of `{name, date?, read?, link?}`. Every list may be empty: its section says there is nothing to report. The model has no calendar: a milestone's variance is in calendar days, and its column says so.

- `health`: `green, amber, red`; `trend`: `up, same, down` (better, unchanged, worse), an arrow and a word.
- Summary view: one screen, printable: overall health and reason, the summary lines, the decisions needed, one card per dimension. Detail and Sources are the other views; print gives the three in sequence.
- Not editable: no editing code in the page. Every element can be picked and commented on.
- Findings: `red` with no decision needed; overall better than the worst dimension; a health with no reason and a decision needed with no owner or date are errors; a milestone not done with a forecast later than its plan while the schedule is green (one done late does not contradict it); forecast over the total budget while the budget is green.

## Token roles

None added.
