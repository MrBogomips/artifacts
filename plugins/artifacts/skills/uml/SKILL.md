---
name: uml
description: "Draw a UML diagram as a self-contained HTML page: class, object, package, component, composite structure, deployment, use case, activity, state machine, sequence, communication, interaction overview or timing. Use when the user asks for one of these or for what it shows: a domain model, the classes of some code, a snapshot of instances, module or layer dependencies, services and their interfaces, the inside of a component, what runs on which server, who uses a system and for what, a call flow or protocol, who calls whom and in which order, a workflow or flowchart with decisions and swimlanes, the lifecycle or status transitions of something, signals over time; or hands over code, a trace, an API description, infrastructure files, user stories, a specification or a DDD model to draw. Also use to change, review or convert a diagram it produced earlier (a .uml.json file). Not for database tables and their keys (erd), nor for planning stories, sprints and releases (agile-board)."
---

# UML diagrams

You write a small JSON model; one command validates it, lays the diagram out and writes the page. Never write HTML, CSS, SVG, colors or coordinates, and never patch the page: they come from the plugin, and they make every artifact match.

## Which diagram

| The user wants to see | Reference | Model file |
|---|---|---|
| Classes, interfaces, enums and how they relate; a domain model | `class-diagram.md` | `<name>.uml.json` |
| Instances at one moment, with their values; example or test data as objects | `object-diagram.md` | `<name>.object.uml.json` |
| Modules, folders, namespaces or layers and what depends on what | `package-diagram.md` | `<name>.package.uml.json` |
| Who uses a system and for what | `use-case-diagram.md` | `<name>.usecase.uml.json` |
| Messages over time: a call flow, a protocol, a trace | `sequence-diagram.md` | `<name>.sequence.uml.json` |
| The same messages over the structure: who is linked to whom | `communication-diagram.md` | `<name>.communication.uml.json` |
| Several interactions and the flow that joins them | `interaction-overview-diagram.md` | `<name>.overview.uml.json` |
| How states change against a time scale | `timing-diagram.md` | `<name>.timing.uml.json` |
| The steps of a process, with decisions, parallel work and lanes | `activity-diagram.md` | `<name>.activity.uml.json` |
| The states of one thing and the events that change them | `state-machine-diagram.md` | `<name>.state.uml.json` |
| Components, their provided and required interfaces and how they connect | `component-diagram.md` | `<name>.component.uml.json` |
| The parts inside one class or component and how they connect | `composite-structure-diagram.md` | `<name>.composite.uml.json` |
| Servers, devices and environments, and what is deployed on them | `deployment-diagram.md` | `<name>.deployment.uml.json` |

## Steps

1. **Read one reference**, `${CLAUDE_PLUGIN_ROOT}/skills/uml/references/<file>`: how to model each kind of source, the fields and a complete example. To change an existing model, read it only when you need a field the file does not use yet.
2. **Write the model**, the only file you write by hand, where the user says or in `./uml/`, with `<name>` taken from the subject. Model what the source holds and invent nothing; ask when a role, a call or a goal is unclear. The page lets the reader hide detail, so never trim for an audience.
3. **Produce the page:**
   ```
   python3 "${CLAUDE_PLUGIN_ROOT}/shared/scripts/artifact_page.py" <model>
   ```
   It writes the page beside the model and prints its path. `--out <file>` writes it elsewhere, `--theme <name|file>` uses a theme for this page only. On errors nothing is written: fix the model and run it again. On exit 3 the project has no theme yet: read `${CLAUDE_PLUGIN_ROOT}/shared/references/theme-choice.md` and follow it, as you do when the user wants another theme from now on. Without `python3`, say it is required and stop.
4. **Report** both paths and what was drawn, in a sentence. Publish the page only when the session can and the user wants it.

To change a diagram, edit its model, keep everything you were not asked to change, and run step 3 again.

## Review in AskStage

When the user reviews on an AskStage board, write the page with `--out .askstage/pages/<name>.html` and list it for one question: it needs no change. The answer's value is `{decision: "approve" | "changes", comments: [{key, element, text}]}`; `key` names the element of the model: `node:<id>`, or its name in a type without ids; `link:<id>`, or `link:<from>-><to>` for a connector without an id, with `#2` for the second one between the same ends. `element` says the same in words. Apply the comments to the model, produce the page again and declare it again.
