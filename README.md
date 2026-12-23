# artifacts

A Claude Code plugin that turns a request into a finished diagram, planning board or project report. Ask in plain words, or hand over code, a schema, requirements, a backlog or a project's registers: a skill writes one self-contained HTML page.

- **One look.** Every type is drawn with the same shapes, colors and controls.
- **Made to be reviewed.** Open a page on its own, publish it, or show it on an [AskStage](https://github.com/MrBogomips/askstage) board and comment on any element.
- **Light, dark and your theme.** Every theme works in both modes; swap the theme and every diagram follows.
- **Cheap to produce.** The agent writes a small data model, never the page.

## Skills

<!-- skills:start -->
| Type | What it produces | Tokens | Time | Evaluated |
|---|---|---:|---:|---|
| [`agile-board`](skills/agile-board/README.md) | Agile planning board: sprints with load against capacity, a roadmap of epics and releases, progress and people allocation; stories can be moved and re-estimated | not measured | not measured | 2026-12-23, validated |
| [`erd`](skills/erd/README.md) | Entity relationship diagram in crow's foot notation, from a description, SQL DDL or an ORM model | -46.9% | -87.9% | 2026-11-17 |
| [`risk-board`](skills/risk-board/README.md) | Risk board: threats and opportunities on a probability and impact matrix, the register and the reviews due; the assessment and the response can be changed | not measured | not measured | 2026-12-23, validated |
| [`roadmap`](skills/roadmap/README.md) | Roadmap: initiatives as bars on lanes over time, with milestones and today, which the person moves, lengthens and shortens by hand | not measured | not measured | 2026-12-23, validated |
| [`schedule`](skills/schedule/README.md) | Project schedule: a Gantt with baseline, milestones and critical path, its dates computed again as the person changes durations, progress and constraints | not measured | not measured | 2026-12-23, validated |
| [`status-report`](skills/status-report/README.md) | Status report: overall health with its reason, the decisions needed and one card per dimension on one screen, then the detail and the sources | not measured | not measured | 2026-12-23, validated |
| [`uml-activity-diagram`](skills/uml/README.md) | UML activity diagram of actions, object nodes, control nodes, partitions and flows, from a process, an algorithm or a workflow | not measured | not measured | 2026-12-23, validated |
| [`uml-class-diagram`](skills/uml/README.md) | UML class diagram from source code, a domain description or a DDD model | -85.5% | -89.8% | 2026-11-18 |
| [`uml-communication-diagram`](skills/uml/README.md) | UML communication diagram of lifelines, links and numbered messages, from a description, code or a sequence model | not measured | not measured | 2026-12-01, derived from [`uml-object-diagram`](skills/uml/README.md) |
| [`uml-component-diagram`](skills/uml/README.md) | UML component diagram of components, ports, provided and required interfaces and their assemblies, from a service or module architecture, source code or a package model | not measured | not measured | 2026-12-23, validated |
| [`uml-composite-structure-diagram`](skills/uml/README.md) | UML composite structure diagram of the internal structure of one class or component: its parts, ports, connectors, interfaces (balls and sockets) and collaborations, from code, a design description or a component model | not measured | not measured | 2026-12-23, validated |
| [`uml-deployment-diagram`](skills/uml/README.md) | UML deployment diagram of nodes, devices, execution environments, the artifacts deployed on them and their communication paths, from infrastructure as code, a topology description or a component model | not measured | not measured | 2026-12-23, validated |
| [`uml-interaction-overview-diagram`](skills/uml/README.md) | UML interaction overview diagram: a flow of control whose nodes are interactions, drawn in place or referred to, from scenarios or sequence models | not measured | not measured | 2026-12-23, validated |
| [`uml-object-diagram`](skills/uml/README.md) | UML object diagram of instances and links, from a described situation, test data or a class diagram | not measured | not measured | 2026-11-19, derived from [`uml-class-diagram`](skills/uml/README.md) |
| [`uml-package-diagram`](skills/uml/README.md) | UML package diagram of nested packages and their dependencies, from a source tree, a description or a class diagram model | not measured | not measured | 2026-11-19, derived from [`uml-class-diagram`](skills/uml/README.md) |
| [`uml-sequence-diagram`](skills/uml/README.md) | UML sequence diagram from code, an API description, a trace or a scenario in prose | -86.3% | -86.2% | 2026-11-30 |
| [`uml-state-machine-diagram`](skills/uml/README.md) | UML state machine diagram of states, composite states with regions, pseudostates and transitions, from a lifecycle, code or a protocol | not measured | not measured | 2026-12-23, validated |
| [`uml-timing-diagram`](skills/uml/README.md) | UML timing diagram from a protocol or signal specification, timestamped logs or a real-time requirement | not measured | not measured | 2026-12-23, validated |
| [`uml-use-case-diagram`](skills/uml/README.md) | UML use case diagram of actors, use cases and system boundaries, from user stories, requirements or a specification | not measured | not measured | 2026-12-01, derived from [`uml-class-diagram`](skills/uml/README.md) |

A row reading "not measured" is a type a person validated on a sample page; one derived from another type names it, and that type's figures are on its skill's page.
<!-- skills:end -->

Tokens and Time are the change against the same prompts without the plugin (lower is better), measured on the version shown on the skill's page.

## Install

The plugin is listed in the `mrbogomips` marketplace:

```
claude plugin marketplace add MrBogomips/claude-plugins
claude plugin install artifacts@mrbogomips
```

Inside a Claude Code session the same two steps are `/plugin marketplace add MrBogomips/claude-plugins` and `/plugin install artifacts@mrbogomips`. After installing, ask for an artifact in plain words (see Usage); the skill is picked up from the request.

## Requirements

- Claude Code with plugin support, and `python3` (3.8 or later, standard library only).
- A network connection when a page opens: most types load their layout library from a CDN, and the `alt` theme its fonts. Without the library a page falls back to a simple grid and says so.

## Usage

```
Draw an ERD of customers, orders, order lines, products and payments.
Draw the class diagram of the code in src/domain.
Draw the sequence of a checkout: the client calls the order service, which ...
Draw the life of an order as a state machine.
Make a sprint board from docs/epics.md for a team of four.
Show the risks in docs/RISKS.md as a risk board.
Make a roadmap of these initiatives that I can rearrange.
Make a Gantt of this plan and show me the critical path.
Make a status report page for the sponsor from docs/status.md.
```

Each skill writes a model (`<name>.<type>.json`, data only) and the page beside it (`<name>.<type>.html`). Ask for a change later and the skill edits the model and writes the page again. Details: [erd](skills/erd/README.md), [uml](skills/uml/README.md), [agile-board](skills/agile-board/README.md), [risk-board](skills/risk-board/README.md), [roadmap](skills/roadmap/README.md), [schedule](skills/schedule/README.md), [status-report](skills/status-report/README.md).

### Pages

- The drawing opens fitted to the window. Drag to pan; Ctrl or Cmd with the wheel, or a pinch, zooms.
- Click an element to highlight what it connects and read its relationships in the side panel. Tab and Enter do the same; Esc releases it.
- The bar holds the level of detail and the switches of the type, the legend and the table.
- The bar zooms the drawing. On its own, a page also has a Dark mode toggle that starts from your system preference.

### Review in AskStage

The same page works as a question on an AskStage board, with nothing to set. It takes the board's mode, neutral colors and fonts, lets you comment on any element, and hands over one decision, Approve or Ask for changes, with your comments. Each comment names the element of the model it is about, so the agent knows what to change.

### Pages you can edit

On a roadmap the reader drags the bars to move, lengthen or shorten them, and adds or removes them. On an agile board, a risk board and a schedule the reader changes the data on the page, and what depends on it is computed again: load, risk scores, dates and the critical path. The changes come back to the model from an AskStage answer, from a page published as an artifact (Save) or from the text of "Copy the changes".

### Themes

`default` uses system fonts and pale header bands, `alt` solid bands and Google Fonts. The first time a skill is used in a project it asks which theme to use and records it as `- artifacts theme: <theme>` under `## Artifacts` in `AGENTS.md` (else `CLAUDE.md`). A theme named in a request applies to that page only. A session that cannot ask uses `default` and records nothing.

For your own theme, copy `shared/themes/default.css`, change the values, keep every token, and give its path. A theme with missing tokens is refused with the list of what is missing.

### From the command line

```
python3 shared/scripts/artifact_page.py order.erd.json --theme alt --out order.html
```

The type comes from the model's file name, the theme from the project when you name none, and the page goes beside the model unless you say where.

## Development

```
bash tests/run-structural-tests.sh   # manifests, themes, style source, page assembly, KPI tooling, documentation
bash evals/run.sh erd                # (or uml-class-diagram) measure a type against a no-plugin baseline (starts real sessions)
python3 evals/kpi.py doc             # regenerate the skills table and the Performance sections
```
