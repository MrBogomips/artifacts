# status-report

Builds a project status report from a written report, the project's registers or a description, as one self-contained HTML page: where the project stands at the end of a period, what the reader has to decide, and the evidence behind it. The skill writes a JSON model; a script validates it and writes the page, so the report has the plugin's shared look.

## What it shows

Three views and a side panel.

- **Summary**: one screen with the overall health and its reason, the decisions needed, the summary lines and one card per dimension.
- **Detail**: outcomes with their evidence, milestones with plan and forecast, budget, risks, scope changes, decisions taken and the next period.
- **Sources**: what was read, the date of its data, and what could not be read.
- **Panel**: findings to decide on (a red health with no decision needed, an overall health better than a dimension, a green schedule with a late milestone not yet done, a green budget with a forecast over the total), the picked element and the notes.

Health, level and trend are never a color alone: a mark shape or an arrow, and a word. A section with nothing to report says so.

## Review and print

The page is read only. In AskStage the reader picks any element, comments on it, and approves or asks for changes. Printing from the browser gives the three views in sequence on a light ground.

The page opens in Italian unless the model says `"lang": "en"`.

## Inputs

| You give | The skill does |
|---|---|
| A written status report | the same facts in the model, nothing added |
| Registers, trackers, a description | facts and sources; a health it cannot back is asked for |
| A change request | edits the model and writes the page again |

By default the model `<name>.status.json` and the page `<name>.status.html` go to `./status-report/`.

The model format, with a complete example, is in [references/model.md](references/model.md). To write a page from a model yourself, from the plugin's root:

```
python3 shared/scripts/artifact_page.py report.status.json
```

The page's controls, the review in AskStage and the themes are in the plugin's README: [Pages](../../README.md#pages).

## Requirements

`python3` (3.8 or later, standard library only). No library is loaded by the page.

<!-- performance:start -->
## Performance

Not measured. A person validated a sample page on 2026-12-23 (plugin 1.1.0). **Decision:** adopt (validated, not measured).
<!-- performance:end -->
