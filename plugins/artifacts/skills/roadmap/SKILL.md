---
name: roadmap
description: "Build a roadmap as one self-contained HTML page: a simple Gantt of initiatives on lanes over months and quarters, with milestones and today, where the reader drags the bars to move them, lengthen and shorten them or put them on another lane, and adds and removes them. Use when the user asks for a roadmap, a product roadmap, a timeline or plan by quarter of initiatives, themes or workstreams, or a simple Gantt to adjust by hand. Also use to change a roadmap made earlier (a .roadmap.json file) or to read back what a person changed on its page. Not for a plan with durations, dependencies or a critical path (schedule), epics, stories, sprints and releases or people's load (agile-board), risks (risk-board), a report to a sponsor (status-report), or a roadmap kept as a written document or Markdown file."
---

# Roadmap

You write one JSON model; one command validates it and writes the page. Never write HTML, CSS or scripts, and never patch the page: they come from the plugin, and the view, the dragging, editing and saving depend on them.

## Steps

1. **Read the format**, `${CLAUDE_PLUGIN_ROOT}/skills/roadmap/references/model.md`, once, before writing the first model.
2. **Write the model** `<name>.roadmap.json`, the only file you write by hand, where the user says or in `./roadmap/`, with `<name>` taken from the subject.
   - Take lanes, initiatives, dates and milestones from the user's sources. Keep their ids and names.
   - Never invent dates: ask, or state in `meta.notes` what you assumed. A quarter or a month given as such runs from its first to its last day.
   - Set `meta.today` to the day the plan is looked at. `meta.lang` is the page's language, `it` by default; use `en` when the user writes in English or asks for it.
3. **Produce the page:**
   ```
   python3 "${CLAUDE_PLUGIN_ROOT}/shared/scripts/artifact_page.py" <model>
   ```
   It writes the page beside the model and prints its path. `--out <file>` writes it elsewhere, `--theme <name|file>` uses a theme for this page only. On errors nothing is written: fix the model and run it again. On exit 3 the project has no theme yet: read `${CLAUDE_PLUGIN_ROOT}/shared/references/theme-choice.md` and follow it, as you do when the user wants another theme from now on. Without `python3`, say it is required and stop.
   A `warning:` line is a finding for the user to decide on, not an error to fix.
4. **Report** the paths, what the roadmap holds in one sentence, and the findings as decisions for the user, briefly. Publish the page only when the session can and the user wants it; saving from the page works only where it is published as an artifact, and elsewhere the page offers to copy the changes.

## Changing a roadmap

- **The user asks for a change**: edit the model, keep everything you were not asked to change, and run steps 3 and 4 again. Read the format only for a field the file does not use yet.
- **The reader changed the page**: read their changes back first, so they are not lost. The source is the saved page fetched to an `.html` file, or an AskStage answer's value or the text of "Copy the changes", as a file or `-` for standard input:
  ```
  python3 "${CLAUDE_PLUGIN_ROOT}/shared/scripts/read_back.py" <source> <model>
  ```
  It rewrites the model after validating it, and prints what changed, the decision and the comments; on any problem it writes nothing. Do not read the page's HTML yourself. An element the reader added may still have the placeholder name "New initiative" or "New milestone" ("Nuova iniziativa", "Nuova milestone"): ask what it is rather than keep it. Then apply the user's request and run steps 3 and 4.

## Review in AskStage

Write the page with `--out .askstage/pages/<name>.html` and list it for one question. The reader can move, add and remove bars and milestones before deciding, and both decisions carry the edits. The answer's value is `{decision: "approve" | "changes", comments: [{key, element, text}], edits: {"item:<id>": {field: value}}}`; a `key`, of a comment or of an edit, is `item:<id>` or `milestone:<id>`. An edit that is `null` removes the element, one with `"+": true` adds it. Save the value to a file and apply it with `read_back.py`, which checks and prints every edit; then apply the comments to the model (one may be about an element the reader then removed: do not bring it back), produce the page again and declare it again.
