## Why

A risk review finds new risks. On the board a person can reassess the risks already there but has to ask the agent to add one, and cannot correct a risk's words. The shared editing adds and removes elements since 1.3.0.

## What Changes

- On `risk-board` a person adds a threat or an opportunity, from the strip or on the matrix cell where it belongs, and removes one. Plugin 1.4.0.
- The title, the statement and the category of any risk become editable, since a new risk needs them.

No exploration and no evaluation, by the person's decision.

## Capabilities

### New Capabilities

None.

### Modified Capabilities
- `risk-board-artifact`: risks added and removed on the page

## Reused

`A.edit.add`, `A.edit.remove` and the Changes tab; the strip's buttons and message line as the roadmap has them; the card's fields.

## Added notation, each drawn with existing roles

None.

## Visual contract

VC-1 to VC-6 are not affected: no new shape, role or style.

## Sample case

The risk board's sample, unchanged.

## Left out

Dragging a risk to another cell; editing the scale, the levels and the categories' list; adding and removing on the agile board and the schedule.

## Impact

`skills/risk-board/`, its tests, `AGENTS.md`, manifest. The roadmap's undo steps move to the shared page, its behavior unchanged. In the shared page, a defect found on the way: what was typed right after Tab, while the page was still drawing, was lost or mixed up on every editable page. A date being typed while a held answer arrived made the page draw without end.
