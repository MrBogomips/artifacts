---
name: risk-board
description: "Build a project risk board as one self-contained HTML page: threats and opportunities on a probability and impact matrix, the risk register, the reviews due and the findings to decide on (high risks with no response or owner, overdue reviews, missing strategies). The reader can change assessment, response, owner and status on the page and save. Use when the user asks for a risk board, a risk matrix or heat map, a visual risk register, or wants to see, assess or review the risks of a project. Also use to change a board made earlier (a .risks.json file) or to read back what a person changed on its page. The neighbours: agile-board for sprints and people, schedule for dates and the critical path, status-report for a report to a sponsor. Not for writing a risk register or report as a Markdown document."
---

# Risk board

You write one JSON model; one command validates it and writes the page. Never write HTML, CSS or scripts, and never patch the page: they come from the plugin, and the views, filters, editing and saving depend on them. Put every risk of the source in the model, closed ones included; the page has filters.

## Steps

1. **Read the format**, `${CLAUDE_PLUGIN_ROOT}/skills/risk-board/references/model.md`, once, before writing the first model.
2. **Write the model** `<name>.risks.json`, the only file you write by hand, where the user says or in `./risk-board/`, with `<name>` taken from the subject.
   - Take risks from the user's sources (a risk register, a list, a description). Keep their ids, scores and wording; state each risk as cause, event and effect only where the source allows it.
   - Never invent an assessment, an owner, a response or a date: leave an optional field out, and ask for `probability`, `impact` and `status` when the source has none. When you propose values, say they are proposals.
   - `meta.date` is the day the register describes: without it no review is overdue. `meta.lang` is the page's language, `it` by default; use `en` when the user writes in English or asks for it.
3. **Produce the page:**
   ```
   python3 "${CLAUDE_PLUGIN_ROOT}/shared/scripts/artifact_page.py" <model>
   ```
   It writes the page beside the model and prints its path. `--out <file>` writes it elsewhere, `--theme <name|file>` uses a theme for this page only. On errors nothing is written: fix the model and run it again. On exit 3 the project has no theme yet: read `${CLAUDE_PLUGIN_ROOT}/shared/references/theme-choice.md` and follow it, as you do when the user wants another theme from now on. Without `python3`, say it is required and stop.
   A `warning:` line is a finding for the user to decide on, not an error to fix.
4. **Report** the paths, what the board holds in one sentence, and the findings as decisions for the user, briefly. Publish the page only when the session can and the user wants it; saving from the page works only where it is published as an artifact, and elsewhere the page offers to copy the changes.

## Changing a board

- **The user asks for a change**: edit the model, keep everything you were not asked to change, and run steps 3 and 4 again. Read the format only for a field the file does not use yet.
- **The reader changed the page**: read their changes back first, so they are not lost. The source is the saved page fetched to a file, an AskStage answer's value or the text of "Copy the changes", as a file or `-` for standard input:
  ```
  python3 "${CLAUDE_PLUGIN_ROOT}/shared/scripts/read_back.py" <source> <model>
  ```
  It rewrites the model after validating it, and prints what changed, the decision and the comments; on any problem it writes nothing. Do not read the page's HTML yourself. Then apply the user's request and run steps 3 and 4.

## Review in AskStage

Write the page with `--out .askstage/pages/<name>.html` and list it for one question. The reader can edit before deciding, and both decisions carry the edits. The answer's value is `{decision: "approve" | "changes", comments: [{key, element, text}], edits: {"risk:<id>": {field: value}}}`; `key` names the risk (`risk:<id>`). Check the value, apply it with `read_back.py` (save the value to a file), then apply the comments, produce the page again and declare it again.
