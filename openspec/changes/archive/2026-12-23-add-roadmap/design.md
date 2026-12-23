## Model

`<name>.roadmap.json`. `meta`: `title` (required), `project`, `lang` (`it` default, `en`), `notes`, `today`, `start` and `end` (the period shown; by default the quarters that hold everything), `snap` (`day`, `week`, `month`; default `week`). `lanes` of `{id, name}`; `items` of `{id, name, lane, start, end, status?, owner?, desc?}`; `milestones` of `{id, name, date, lane?}`, one without a lane belongs to the whole roadmap and stands on a row of its own at the top.

Dates are `YYYY-MM-DD`, both ends included. `status`: `planned` (default), `active`, `done`, `risk`, `late`. An end before its start, an unknown lane, a repeated id are errors.

## Views

- **Roadmap**: lanes as rows, their name column fixed while time scrolls; quarters and months on the axis, weeks when the scale allows. Overlapping bars of a lane stack on as few lines as possible, in a stable order. The name is in the bar, or beside it when it does not fit. Milestones are labelled. Zoom: Year, Quarter, Month; at first the whole period fits the width when the bars stay readable. Opens on today when the period does not fit.
- **List**: a table by lane with dates, length in weeks, status, owner.

## Direct manipulation

- One module of pure functions, `roadmap-move.js` (`move`, `resize`, `snapTo`, `stack`), tested without a browser; the pointer code calls it.
- Pointer events, mouse, pen and touch alike. A drag starts after 4px, so a click still picks. The body moves the bar in time and, vertically, to another lane; an edge changes one end, never past the other: one snap unit is the shortest length. On touch a bar is dragged after it is picked, so that a swipe still scrolls.
- Snap: day, week (Monday to Sunday) or month, chosen in the strip; Alt while dragging moves by the day. A bar whose two ends stand on unit borders keeps its number of units when moved (January to March becomes February to April); any other keeps its length in days and its start snaps.
- While dragging: the bar follows, the new dates and the length show beside it, the landing lane is marked, a faint outline stays where it was. Nothing is stored until the drop; Esc cancels. Near the edge the view scrolls, and the period grows when a bar passes its end.
- Keyboard on a focused bar: left and right move it by one unit, Shift with them moves its end, Alt with them its start, up and down change lane; a live region says the new dates. A run of arrow keys on one bar is one step to undo.
- An Undo button in the strip, and Ctrl or Cmd Z outside a text field, take back the last step. The Changes tab keeps its Undo per element, and undoing there clears the steps of that element.
- The panel of a picked element has fields for name, lane, dates and status, for precise values and for who cannot drag.
- A closed board session or a locked page: no handles, no drag.

Editable: item `name, lane, start, end, status`; milestone `name, date, lane`. `A.edit.accepts` checks each value, `A.edit.refusal` an end before its start.

## Findings

Ended before today and not done; started before today and still planned. Same function on both sides, tied by parity cases. Without `today` there are none.

## Token roles

None added.
