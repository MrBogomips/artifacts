---
name: erd
description: "Draw an entity relationship diagram (ERD) as a self-contained HTML page in crow's foot notation. Use when the user asks for an ERD, a data model, schema or database diagram, wants to see the tables of a database and how their foreign keys join them, or hands over SQL DDL, a migration or an ORM model to draw. Also use to change or review an ERD it produced earlier (a .erd.json file). Not for classes with operations or a domain model of the code (uml)."
---

# ERD

You write a small JSON model; one command validates it, lays the diagram out and writes the page. Never write HTML, CSS, SVG, colors or coordinates, and never patch the page: they come from the plugin, and they make every artifact match.

## Steps

1. **Read the format**, `${CLAUDE_PLUGIN_ROOT}/skills/erd/references/model.md`: how to model each kind of source, the fields and a complete example. To change an existing model, read it only when you need a field the file does not use yet.
2. **Write the model** `<name>.erd.json`, the only file you write by hand, where the user says or in `./erd/`, with `<name>` taken from the subject. The page lets the reader hide columns, so never trim for an audience.
3. **Produce the page:**
   ```
   python3 "${CLAUDE_PLUGIN_ROOT}/shared/scripts/artifact_page.py" <model>
   ```
   It writes the page beside the model and prints its path. `--out <file>` writes it elsewhere, `--theme <name|file>` uses a theme for this page only. On errors nothing is written: fix the model and run it again. On exit 3 the project has no theme yet: read `${CLAUDE_PLUGIN_ROOT}/shared/references/theme-choice.md` and follow it, as you do when the user wants another theme from now on. Without `python3`, say it is required and stop.
4. **Report** both paths and what was drawn, in a sentence. Publish the page only when the session can and the user wants it.

To change an ERD, edit its model, keep everything you were not asked to change, and run step 3 again.

## Review in AskStage

When the user reviews on an AskStage board, write the page with `--out .askstage/pages/<name>.html` and list it for one question: it needs no change. The answer's value is `{decision: "approve" | "changes", comments: [{key, element, text}]}`; `key` names the element of the model: `node:<table>`, or `link:<from>-><to>` for a relationship, with `#2` for the second one between the same tables. Apply the comments to the model, produce the page again and declare it again.
