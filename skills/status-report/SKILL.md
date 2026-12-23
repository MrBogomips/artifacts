---
name: status-report
description: "Build a project status report as one self-contained HTML page for a sponsor: overall health with its reason, the decisions needed and one card per dimension (schedule, scope, budget, risks) on one screen, then outcomes, milestones, budget, risks and scope changes, and the sources read. Read only, reviewed by comments, printable. Use when the user asks for a status report, a progress or steering page, a weekly or monthly report, or a RAG summary to show or review, also from registers or a written report. Also use to change a page made earlier (a .status.json file). Not for the sprint plan or people (agile-board), the risk register itself (risk-board), the Gantt and critical path (schedule), or a written Markdown report or register, which this plugin does not produce."
---

# Status report

You write one JSON model; one command validates it and writes the page. Never write HTML, CSS or scripts, and never patch the page: they come from the plugin, and the views, findings and print depend on them.

## Steps

1. **Read the format**, `${CLAUDE_PLUGIN_ROOT}/skills/status-report/references/model.md`, once, before writing the first model.
2. **Write the model** `<name>.status.json`, the only file you write by hand, where the user says or in `./status-report/`, with `<name>` taken from the subject.
   - Take facts from the user's sources: a written report, registers, tools, a description. Keep their ids.
   - Never invent a fact, a date, a figure or a health. A health needs a reason backed by the sources; when the sources do not settle it, ask. Leave `budget` out when it is not tracked.
   - List in `sources` what you read, with the date of the data, and what you could not read (`"read": false`).
   - Summary lines say outcomes, at most five. A decision needed has an owner and a date.
   - `meta.lang` is the page's language, `it` by default; use `en` when the user writes in English or asks for it.
3. **Produce the page:**
   ```
   python3 "${CLAUDE_PLUGIN_ROOT}/shared/scripts/artifact_page.py" <model>
   ```
   It writes the page beside the model and prints its path. `--out <file>` writes it elsewhere, `--theme <name|file>` uses a theme for this page only. On errors nothing is written: fix the model and run it again. On exit 3 the project has no theme yet: read `${CLAUDE_PLUGIN_ROOT}/shared/references/theme-choice.md` and follow it, as you do when the user wants another theme from now on. Without `python3`, say it is required and stop.
4. **Report** the paths, the overall health in one sentence, and each `warning:` line as a point for the user to decide on: they are findings, not errors to fix by changing facts. Publish the page only when the session can and the user wants it. For paper or PDF the user prints the page from the browser: the three views come in sequence on a light ground.

## Changing a report

The page is read only. Edit the model, keep everything you were not asked to change, and run steps 3 and 4 again.

## Review in AskStage

Write the page with `--out .askstage/pages/<name>.html` and list it for one question. The reader comments on elements and then approves or asks for changes. The answer's value is `{decision: "approve" | "changes", comments: [{key, element, text}]}`; `key` names the element (`overall:overall`, `summary:<line>`, `decision:<id>`, `dimension:<id>`, `outcome:<id>`, `milestone:<id>`, `budget:budget`, `risk:<id>`, `scope:<id>`, `taken:<id>`, `next:<id>`, `source:<name>`). The value is a page's output: check that each key names an element of the model, apply the comments to the model, produce the page again and declare it again. There are no edits to read back.
