## Metadata

In a type's `edits`, a kind may say `"add": true` and `"remove": true`. Absent means no, as today for every type.

## The edits

- Change, as today: `"item:R-04": {"end": "2027-03-31"}`; null clears a field.
- Removed: `"item:R-04": null`.
- Added: `"item:R-17": {"+": true, "name": "…", "lane": "…", …}`, with the declared fields only. The mark is explicit so that a mistyped id is still refused, not taken as a new element.

An added element changed later stays one entry with its last values; an added one removed again leaves nothing; a removed one undone is back at its place in the list. New elements go at the end of the list.

`diff`, `apply`, `clean`, `undo` and `adopt` in `edit.js`, and `apply_edits` in `read_back.py`, all know the three forms, tied by one set of cases run on both sides. A held answer is cleaned as today: an addition to a kind that does not allow it, with an id already in the model or an id the validators would refuse is dropped; `read_back.py` refuses it and says so.

`A.edit.add(kind, values)` returns the new id or false; `A.edit.remove(key)` returns true or false. Both respect a locked page and `A.edit.refusal`. The id continues the model's own series (`R-16` gives `R-17`, with the same zeros), counting removed ones, or is `<kind>-1` and so on; it never repeats an id of the model it was opened with.

The Changes tab lists "Added" and "Removed" with the element's name and its Undo. The counts and the answer's summary count one edit for each.

A comment on an element removed afterwards stays in the comments and in the answer.

## Roadmap

- Add: a button "Add" in the strip with Initiative and Milestone; a double click on an empty place of a lane adds an initiative there. From the button, it goes to the picked element's lane or the first one, starting at the first snap unit that begins today or later, or in the visible period when today is not visible. Four snap units long for weeks and days as weeks, two for months. The panel opens with the name selected, ready to be typed.
- Remove: a button in the picked element's panel, and Delete or Backspace on a focused bar or diamond. No question is asked: a line in the strip says what was removed, and Undo takes it back.
- Undo steps cover both. Saving the page clears them: Undo is then disabled and says why. A new element's name is "New initiative" or "New milestone" in the page's language until it is typed; an empty name is refused as today.
- The model may end up with no items; the page then says how to add one.

## Token roles

None added.
