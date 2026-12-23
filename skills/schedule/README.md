# schedule

Builds a project schedule from a schedule register, an export or a description, as one self-contained HTML page: when each activity and milestone happens, what is on the critical path and how far the plan is from its baseline. The skill writes a JSON model; a script validates it and writes the page, which computes the dates again as the reader changes the plan.

## What it shows

Three views, a strip of figures and filters above them, and a side panel.

- **Gantt**: activities by phase with their progress, the baseline under each bar, milestones, dependencies, days off and the status date; a time scale in days, weeks or months; switches for dependencies, baseline and "Critical only". Picking an activity highlights what it follows and what follows it.
- **Milestones**: baseline, forecast or actual date, deadline, variance in working days and state.
- **Critical path**: the chains, then every activity with early and late dates, float and variance.
- **Panel**: findings to decide on (deadlines missed, negative float, milestones still to reach that are behind the baseline, open starts and ends, work due and not finished), the picked activity's card, the list of changes and the notes.

The page opens in Italian unless the model says `"lang": "en"`.

## Editing and saving

In an activity's card the reader changes duration, progress, start constraint and deadline: dates, float, the critical path and the findings follow at once. The Changes tab lists every change with an Undo. Where the page is published as an artifact it saves them; elsewhere it says it is a simulation and offers to copy the changes. `shared/scripts/read_back.py` brings a saved page, an AskStage answer or the copied changes back into the model. Baselines are not editable.

In AskStage the reader edits and then approves or asks for changes: both decisions carry the edits.

## Inputs

| You give | The skill does |
|---|---|
| A schedule register or an export of a plan | activities, dependencies, actual dates and baselines, ids kept |
| A description with durations and what depends on what | the same, and it says what it had to assume |
| Holidays and closures | days off of the calendar |
| A change request, or what a reader changed on the page | edits the model, or reads the changes back, and writes the page again |

By default the model `<name>.schedule.json` and the page `<name>.schedule.html` go to `./schedule/`.

The model format, with a complete example, is in [references/model.md](references/model.md). To write a page from a model yourself, from the plugin's root:

```
python3 shared/scripts/artifact_page.py plan.schedule.json
```

There is no resource leveling, people, costs, earned value or start-to-finish dependency. The page's controls, the review in AskStage and the themes are in the plugin's README: [Pages](../../README.md#pages).

## Requirements

`python3` (3.8 or later, standard library only). No library is loaded by the page.

<!-- performance:start -->
## Performance

Not measured. A person validated a sample page on 2026-12-23 (plugin 1.1.0). **Decision:** adopt (validated, not measured).
<!-- performance:end -->
