# agile-board

Builds an agile planning board from a backlog, an epics file or a description, as one self-contained HTML page: what is planned in each sprint, whether it fits the team's capacity and whether each release makes its date. The skill writes a JSON model; a script validates it and writes the page, so the board has the plugin's shared look and the reader can change the plan on it.

## What it shows

Four views, a strip of release verdicts and filters above them, and a side panel.

- **Sprint**: a column per sprint with its load against capacity, the stories grouped by epic, and a column for what is outside the sprints.
- **Roadmap**: a bar per epic along the sprints, with the release dates and today marked.
- **Progress**: a card per release (does it fit, and why not) and a burn-up of scope, capacity, plan and work done.
- **People**: load against capacity per person and sprint, with their stories.
- **Panel**: findings to decide on (over-allocation, dependencies planned too late, release slips, missing estimates), the estimation assumptions as sliders, the picked story, epic, sprint, person or release, the list of changes, and the notes of the plan.

With automatic planning the page spreads the work over the team's capacity and plans again at every slider change.

## Editing and saving

The page is editable as it opens: drag a story to another sprint, change its assignee, status, release or estimate in its card, move a slider, or freeze an automatic plan. The Changes tab lists every change with an Undo. Where the page is published as an artifact it saves them; elsewhere it says it is a simulation and offers to copy the changes. `shared/scripts/read_back.py` brings a saved page, an AskStage answer or the copied changes back into the model.

In AskStage the reader edits and then approves or asks for changes: both decisions carry the edits.

The page opens in Italian unless the model says `"lang": "en"`.

## Inputs

| You give | The skill does |
|---|---|
| An epics file or a backlog | one epic and one story per entry, ids and requirement references kept |
| Dates and a team | sprints, people, capacities and releases; nothing is invented |
| A sizing driver (acceptance scenarios, screens) | `size` on each story and an estimation rule per type, as sliders |
| A change request, or what a reader changed on the page | edits the model, or reads the changes back, and writes the page again |

By default the model `<name>.board.json` and the page `<name>.board.html` go to `./agile-board/`.

The model format, with a complete example, is in [references/model.md](references/model.md). To write a page from a model yourself, from the plugin's root:

```
python3 shared/scripts/artifact_page.py plan.board.json
```

The page's controls, the review in AskStage and the themes are in the plugin's README: [Pages](../../README.md#pages).

## Requirements

`python3` (3.8 or later, standard library only). No library is loaded by the page.

<!-- performance:start -->
## Performance

Not measured. A person validated a sample page on 2026-12-23 (plugin 1.0.0). **Decision:** adopt (validated, not measured).
<!-- performance:end -->
