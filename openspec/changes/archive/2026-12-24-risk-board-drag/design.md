## The gesture

`shared/page/drag.js` (`A.drag(spec)`) holds what does not depend on the type: a drag begins after 4 pixels, by touch only on the picked element so that a swipe still scrolls, Esc or a redraw ends it with nothing set, the click that ends it picks nothing, and the view scrolls near its edges. The type says what follows the pointer and what a drop sets.

## On the matrix

- A copy of the mark follows the pointer with the assessment it would take ("High 16, 4 × 4"); the mark stays in its cell, faded; the cell under the pointer has the dashed outline.
- Only cells of the risk's own matrix take it. Dropped anywhere else, or on its own cell, nothing changes.
- A drop sets probability and impact in one change and one undo step; an open card becomes that of the risk moved, by the arrows too. The strip says how to move a risk until something has happened. The target stays as it is: if it no longer improves the assessment, the findings say so.
- Arrows on a focused mark: up and down for the probability, right and left for the impact, within the scale. A run of presses is one undo step.
- A page that is locked moves nothing.

## Token roles

None added.
