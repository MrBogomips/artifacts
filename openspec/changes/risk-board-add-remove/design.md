## Metadata

The `risk` kind gets `"add": true, "remove": true`; its fields gain `type`, `title`, `risk`, `category`, `raised`. `type` and `raised` are accepted only on an addition: a threat does not turn into an opportunity on the page, because its strategies would no longer fit.

## Adding

- Strip: "+ Threat" and "+ Opportunity". A double click on an empty part of a matrix cell adds one of that matrix's type with the cell's probability and impact. A focused cell does the same with Enter.
- The new risk is `open`, raised on `meta.date` when there is one, with the middle of the scale for both values when it comes from the strip, no strategy, no response, no owner. It takes the category and the owner the filters are set to, so that it does not vanish at once; a status filter or a search that would hide it is cleared.
- Its title is "New threat" or "New opportunity" in the page's language, its statement the same until written. The panel opens with the title selected; Tab goes on to the statement, the category, then probability and impact.
- When the board had no opportunities, the first one brings up their matrix.

The findings follow as for any risk: a new high threat with no response is something to decide, and that is right.

## Writing

`title` is one line, `risk` a text area; both change the model when the field is left. The statement is required: an empty one is refused and the field takes its value back. An empty title clears it, as the statement then names the risk.

## Removing

A button in the card, and Delete or Backspace on a focused mark or row, never in a text field. No question is asked: the strip says what was removed, and the strip's Undo takes it back. Next to the button the card says that a closed risk stays in the register, since that is the usual way to retire one.

The board may end up with no risks; the page then says how to add one.

## Undo

One Undo in the strip, and Ctrl or Cmd Z outside a text field, for every change of the page, last one first: the roadmap's steps, moved to `shared/page/steps.js` (`A.steps`) and used by both types. A Save starts them again.

## Token roles

None added.
