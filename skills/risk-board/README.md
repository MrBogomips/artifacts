# risk-board

Builds a project risk board from a risk register, a list or a description, as one self-contained HTML page: which risks matter now, what each response is and which reviews are due. The skill writes a JSON model; a script validates it and writes the page, so the board has the plugin's shared look and the reader can change the assessment on it.

## What it shows

Three views, a strip of counts and filters above them, and a side panel.

- **Matrix**: probability upward and impact to the right, one matrix for threats and one for opportunities, each open or occurred risk at its place, and the list by score. The target of the picked risk, or of all with the Targets switch, is an open mark in its cell, joined from the risk.
- **Register**: every risk with its assessment, target, strategy and response, owner, status and review date; closed ones at the end.
- **Reviews**: what is not closed, by review date, the overdue ones first.
- **Panel**: findings to decide on (high threats with no response or owner, overdue reviews, missing strategies, targets that do not improve, high threats accepted, occurred risks with no response), the card of the picked risk, the list of changes, and the notes of the register.

Score and level are computed from probability and impact. A level is said by a mark's shape and a word, never by color alone.

## Editing and saving

The card of a risk changes its title, statement, category, probability, impact, target, strategy, response, owner, status and review date; the matrix, score, level and findings follow at once. Undo in the strip, or Ctrl/Cmd Z outside a field, takes back the last change, one at a time, until a Save. The Changes tab lists every change with an Undo. Where the page is published as an artifact it saves them; elsewhere it says it is a simulation and offers to copy the changes. `shared/scripts/read_back.py` brings a saved page, an AskStage answer or the copied changes back into the model. Each text holds at most 2000 characters.

The reader also moves, adds and removes risks. By touch a risk is picked first and then dragged:

| The reader | The board |
|---|---|
| Presses + Threat or + Opportunity | Adds an open risk in the middle of the scale, taking the category and owner the filters are set to |
| Double clicks an empty part of a matrix cell, or presses Enter on a focused one | Adds one of that matrix's type with the cell's probability and impact |
| Drags a risk to another cell of its matrix, or presses the arrows on a focused one | Sets its probability and impact; Esc while dragging leaves it as it was |
| Presses Delete or Backspace on a focused mark or row, or Remove in the card | Removes it at once |

A closed risk stays in the register, so closing is the usual way to retire one.

In AskStage the reader edits and then approves or asks for changes: both decisions carry the edits.

The page opens in Italian unless the model says `"lang": "en"`.

## Inputs

| You give | The skill does |
|---|---|
| A risk register or a table | one risk per row, ids and wording kept |
| A list or a description of worries | risks written as cause, event and effect; assessments it cannot find are asked for |
| A change request, or what a reader changed on the page | edits the model, or reads the changes back, and writes the page again |

By default the model `<name>.risks.json` and the page `<name>.risks.html` go to `./risk-board/`.

The model format, with a complete example, is in [references/model.md](references/model.md). To write a page from a model yourself, from the plugin's root:

```
python3 shared/scripts/artifact_page.py shop.risks.json
```

The page's controls, the review in AskStage and the themes are in the plugin's README: [Pages](../../README.md#pages).

## Requirements

`python3` (3.8 or later, standard library only). No library is loaded by the page.

<!-- performance:start -->
## Performance

Not measured. A person validated a sample page on 2026-12-23 (plugin 1.4.0). **Decision:** adopt (validated, not measured).
<!-- performance:end -->
