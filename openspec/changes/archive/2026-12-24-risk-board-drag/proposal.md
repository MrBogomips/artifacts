## Why

In a risk review the assessment is discussed on the matrix, and changing it means finding two lists in the card. The roadmap's bars are dragged; a risk should be too.

## What Changes

- On the matrix a person drags a risk to another cell, or moves it with the arrows, and its probability and impact follow. Plugin 1.5.0.
- The gesture of the roadmap's drag moves to the shared page and serves both types; the roadmap behaves as before.

No exploration and no evaluation, by the person's decision.

## Capabilities

### New Capabilities

None.

### Modified Capabilities
- `risk-board-artifact`: a risk reassessed by moving its mark on the matrix

## Reused

The roadmap's gesture, its dashed landing outline and its note beside the pointer; the undo steps, the strip's message and the Changes tab.

## Added notation, each drawn with existing roles

None: the landing outline and the note are the roadmap's.

## Visual contract

VC-1: the same gesture looks the same on both types. VC-2 to VC-6 are not affected: every value is a token.

## Sample case

The risk board's sample, unchanged.

## Left out

Dragging a target; turning a threat into an opportunity by dropping it on the other matrix; dragging in the register.

## Impact

`shared/page/drag.js` (new), `skills/risk-board/`, `skills/roadmap/`, tests, `AGENTS.md`, manifest.
