---
name: agile-board
description: "Build an agile planning board as one self-contained HTML page: sprints with load against capacity, epics and stories, a roadmap of epics and releases, progress and burn-up, people allocation per sprint, estimation assumptions as sliders with automatic re-planning, and findings to decide on (over-allocation, late dependencies, release slips). The reader can edit the plan on the page. Use when the user asks for an agile board, a sprint plan or sprint board, a release plan, a roadmap of epics and releases, a team allocation or capacity view, or wants to see or review a backlog or a set of epics and stories. Also use to change a board made earlier (a .board.json file) or to read back what a person changed on its page. Not for a Gantt, a project plan by activities and dates or a critical path (schedule), a roadmap of initiatives moved by hand (roadmap), a project's risks (risk-board), a report to a sponsor (status-report), a plan or roadmap kept as a written document or Markdown file, or drawing what stories describe, such as a process or its states (uml)."
---

# Agile board

You write one JSON model; one command validates it and writes the page. Never write HTML, CSS or scripts, and never patch the page: they come from the plugin, and the views, filters, editing and saving depend on them. Model the whole plan the sources give you; the page has filters, so never trim items for an audience.

## Steps

1. **Read the format**, `${CLAUDE_PLUGIN_ROOT}/skills/agile-board/references/model.md`, once, before writing the first model.
2. **Write the model** `<name>.board.json`, the only file you write by hand, where the user says or in `./agile-board/`, with `<name>` taken from the subject.
   - Take epics, stories, releases, sprints and people from the user's sources (an epics file, a backlog, an export, a description). Keep their ids and titles; put requirement ids in `reqs`.
   - Estimates are often missing early: leave `estimate` out rather than invent one. When the sources give a sizing driver (acceptance scenarios, screens), put it in `size`, add an estimation rule per item type and state the rule values in `meta.notes` as assumptions: the reader tunes them with the sliders.
   - Planning: `auto` when the user wants to see how the work spreads over the team's capacity (each item needs an assignee), `manual` when the sprints are already decided. Never invent people, dates or capacities: ask, or leave them out.
   - `meta.lang` is the page's language, `it` by default; use `en` when the user writes in English or asks for it.
3. **Produce the page:**
   ```
   python3 "${CLAUDE_PLUGIN_ROOT}/shared/scripts/artifact_page.py" <model>
   ```
   It writes the page beside the model and prints its path. `--out <file>` writes it elsewhere, `--theme <name|file>` uses a theme for this page only. On errors nothing is written: fix the model and run it again. On exit 3 the project has no theme yet: read `${CLAUDE_PLUGIN_ROOT}/shared/references/theme-choice.md` and follow it, as you do when the user wants another theme from now on. Without `python3`, say it is required and stop.
   A `warning:` line is a finding for the user to decide on, not an error to fix. With `auto` planning only the page computes load, dependencies and release fit, under "To decide": say so.
4. **Report** the paths, what the board holds in one sentence, and the findings as decisions for the user, briefly. Publish the page only when the session can and the user wants it; saving from the page works only where it is published as an artifact, and elsewhere the page offers to copy the changes.

## Changing a board

- **The user asks for a change**: edit the model, keep everything you were not asked to change, and run steps 3 and 4 again. Read the format only for a field the file does not use yet.
- **The reader changed the page**: read their changes back first, so they are not lost. The source is the saved page fetched to a file, an AskStage answer's value or the text of "Copy the changes", as a file or `-` for standard input:
  ```
  python3 "${CLAUDE_PLUGIN_ROOT}/shared/scripts/read_back.py" <source> <model>
  ```
  It rewrites the model after validating it, and prints what changed, the decision and the comments; on any problem it writes nothing. Do not read the page's HTML yourself. Then apply the user's request and run steps 3 and 4.

## Review in AskStage

Write the page with `--out .askstage/pages/<name>.html` and list it for one question. The reader can edit before deciding, and both decisions carry the edits. The answer's value is `{decision: "approve" | "changes", comments: [{key, element, text}], edits: {"item:<id>": {field: value}}}`; `key` names the element of the model (`item:<id>`, `epic:<id>`, `sprint:<id>`, `person:<id>`, `release:<id>`, `rule:<id>`). Check the value, apply it with `read_back.py` (save the value to a file), then apply the comments, produce the page again and declare it again.
