# roadmap

Builds a roadmap from a plan, a list of initiatives or a description, as one self-contained HTML page: what runs when, on which lane, and the milestones. The reader adjusts it by hand, dragging the bars. The skill writes a JSON model; a script validates it and writes the page.

## What it shows

Two views, a strip of figures and controls above them, and a side panel.

- **Roadmap**: lanes as rows, quarters, months and weeks across, initiatives as bars with their status mark, milestones as diamonds, a dashed line on today. Zoom by year, quarter or month.
- **List**: the initiatives by lane with dates, length in weeks, status and owner.
- **Panel**: points to decide on (ended and not done, started and still planned), the picked element's card, the list of changes and the notes.

The page opens in Italian unless the model says `"lang": "en"`.

## Editing and saving

| The reader | What happens |
|---|---|
| Drags a bar or a milestone | It moves in time, and onto another lane; a milestone always moves by the day |
| Drags an edge | Only that end changes; one snap unit is the shortest length |
| Holds Alt while dragging | Snaps by the day; otherwise by day, week or month as chosen |
| Presses Esc while dragging | Everything stays as it was |
| Uses the arrows on a focused bar or milestone | Moves it by one unit, up and down change lane; on a bar Shift moves the end, Alt the start |
| Presses Undo, or Ctrl/Cmd Z | Takes back the last step. A Save clears the steps: what was saved is no longer taken back this way |
| Uses the card's fields | Sets name, lane, dates and status; a milestone's name, lane and date |
| Presses + Initiative or + Milestone in the strip | A new initiative or milestone appears on the picked element's lane, else the first one, at today or in the part in sight, its name ready to be typed. An initiative lasts four weeks, or two months when snapping by month |
| Double clicks an empty place of a lane | A new initiative appears there |
| Presses Delete or Backspace on a focused bar or diamond, or Remove in its card | It is removed at once; Undo brings it back |

By touch a bar is picked first and then dragged, so that a swipe still scrolls. The Changes tab lists every change with an Undo. Where the page is published as an artifact it saves them; elsewhere it says it is a simulation and offers to copy the changes. `shared/scripts/read_back.py` brings a saved page, an AskStage answer or the copied changes back into the model. A closed AskStage session or a locked page takes no change.

In AskStage the reader edits and then approves or asks for changes: both decisions carry the edits.

## Inputs

| You give | The skill does |
|---|---|
| A list of initiatives with their dates or quarters | lanes, initiatives and milestones, ids kept |
| A description of the plan | the same, and it says what it had to assume |
| A change request, or what a reader changed on the page | edits the model, or reads the changes back, and writes the page again |

By default the model `<name>.roadmap.json` and the page `<name>.roadmap.html` go to `./roadmap/`.

The model format, with a complete example, is in [references/model.md](references/model.md). To write a page from a model yourself, from the plugin's root:

```
python3 shared/scripts/artifact_page.py plan.roadmap.json
```

There are no dependencies, working days, float, critical path, baselines or people's load, and lanes are not added or removed on the page. The page's controls, the review in AskStage and the themes are in the plugin's README: [Pages](../../README.md#pages).

## Requirements

`python3` (3.8 or later, standard library only). No library is loaded by the page.

<!-- performance:start -->
## Performance

Not measured. A person validated a sample page on 2026-12-23 (plugin 1.2.0). **Decision:** adopt (validated, not measured).
<!-- performance:end -->
