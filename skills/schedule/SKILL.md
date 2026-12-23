---
name: schedule
description: "Build a project schedule as one self-contained HTML page: a Gantt with baseline, milestones, dependencies and the critical path, with dates and float computed from durations, calendar and progress, and recomputed as the reader changes the plan. Use when the user asks for a Gantt, a project plan or timeline with activities and dates, a critical path or a milestone plan, or wants to know what happens if an activity takes longer. Also use to change a schedule made earlier (a .schedule.json file) or to read back what a person changed on its page. Not for sprints, a backlog, a roadmap of epics or people's load (agile-board), a roadmap or simple Gantt of initiatives moved by hand (roadmap), risks (risk-board), a report to a sponsor (status-report), or a plan or schedule register kept as a written document or Markdown file."
---

# Schedule

You write one JSON model; one command validates it and writes the page. Never write HTML, CSS or scripts, and never patch the page: they come from the plugin, and the views, the computed dates, editing and saving depend on them. Never compute dates, float or the critical path yourself. Model the whole plan the sources give you; the page has filters.

## Steps

1. **Read the format**, `${CLAUDE_PLUGIN_ROOT}/skills/schedule/references/model.md`, once, before writing the first model.
2. **Write the model** `<name>.schedule.json`, the only file you write by hand, where the user says or in `./schedule/`, with `<name>` taken from the subject.
   - Take activities, durations, dependencies, actual dates and baselines from the user's sources (a schedule register, an export, a description). Keep their ids and names.
   - Never invent durations, dependencies or dates: ask, or state in `meta.notes` what you assumed.
   - Planned dates that durations and dependencies explain are not copied into `start`: there they would pin the activity. They belong in a baseline, when the plan was approved. Set `meta.statusDate` whenever there is progress.
   - `meta.lang` is the page's language, `it` by default; use `en` when the user writes in English or asks for it.
3. **Produce the page:**
   ```
   python3 "${CLAUDE_PLUGIN_ROOT}/shared/scripts/artifact_page.py" <model>
   ```
   It writes the page beside the model and prints its path. `--out <file>` writes it elsewhere, `--theme <name|file>` uses a theme for this page only. On errors nothing is written: fix the model and run it again. On exit 3 the project has no theme yet: read `${CLAUDE_PLUGIN_ROOT}/shared/references/theme-choice.md` and follow it, as you do when the user wants another theme from now on. Without `python3`, say it is required and stop.
   A `warning:` line is a finding for the user to decide on, not an error to fix.
4. **Report** the paths, what the schedule holds in one sentence, and the findings as decisions for the user, briefly. For the end date and the critical path point to the page: the command does not print them. Publish the page only when the session can and the user wants it; saving from the page works only where it is published as an artifact, and elsewhere the page offers to copy the changes.

## Changing a schedule

- **The user asks for a change**: edit the model, keep everything you were not asked to change, and run steps 3 and 4 again. Read the format only for a field the file does not use yet. A new approved plan is a new baseline; never change an old one.
- **The user asks "what if"**: the reader can try it on the page. To show it yourself, change a copy of the model under another name and leave the plan as it is.
- **The reader changed the page**: read their changes back first, so they are not lost. The source is the saved page fetched to an `.html` file, or an AskStage answer's value or the text of "Copy the changes", as a file or `-` for standard input:
  ```
  python3 "${CLAUDE_PLUGIN_ROOT}/shared/scripts/read_back.py" <source> <model>
  ```
  It rewrites the model after validating it, and prints what changed, the decision and the comments; on any problem it writes nothing. Do not read the page's HTML yourself. Then apply the user's request and run steps 3 and 4.

## Review in AskStage

Write the page with `--out .askstage/pages/<name>.html` and list it for one question. The reader can edit before deciding, and both decisions carry the edits. The answer's value is `{decision: "approve" | "changes", comments: [{key, element, text}], edits: {"activity:<id>": {field: value}}}`; `key` names the activity (`activity:<id>`). Save the value to a file and apply it with `read_back.py`, which checks it; then apply the comments to the model, produce the page again and declare it again.
