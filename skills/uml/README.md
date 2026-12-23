# uml

Draws UML diagrams from code, traces, requirements or plain words, each as one self-contained HTML page. The skill writes a small JSON model; a script validates it, lays the diagram out and writes the page, so every diagram has the plugin's shared look.

## Diagrams

| Ask for | From | Model file |
|---|---|---|
| Class diagram: classes, interfaces and enumerations with members, the six UML relationships, packages | source code, a domain description, a DDD model | `<name>.uml.json` |
| Object diagram: instances with their values and links | a situation, test data, a class model with example data | `<name>.object.uml.json` |
| Package diagram: nested packages with import, access and merge | a source tree, a layered architecture, a class model | `<name>.package.uml.json` |
| Use case diagram: actors, use cases, subjects, include and extend | user stories, requirements, a feature list | `<name>.usecase.uml.json` |
| Sequence diagram: messages over time, fragments, reusable interactions, notes | code, an API description, a trace, a scenario | `<name>.sequence.uml.json` |
| Communication diagram: numbered messages along the links between objects | a scenario, code, an existing sequence model | `<name>.communication.uml.json` |
| Interaction overview: interactions, in place or by reference, joined by a flow | a scenario with several exchanges | `<name>.overview.uml.json` |
| Timing diagram: states and values of lifelines against a time scale, messages, constraints | a protocol, a trace with times | `<name>.timing.uml.json` |
| Activity diagram: actions, decisions, parallel flows, lanes, objects, signals | a process, a procedure, code | `<name>.activity.uml.json` |
| State machine: states, nested and parallel, transitions with events and guards | a status field, a specification, code | `<name>.state.uml.json` |
| Component diagram: components, ports, provided and required interfaces | modules, services, an architecture description | `<name>.component.uml.json` |
| Composite structure: the parts, ports and connectors inside one class | a class or a component and its internals | `<name>.composite.uml.json` |
| Deployment diagram: nodes, environments, artifacts, communication paths | infrastructure files, an environment description | `<name>.deployment.uml.json` |

The formats, with an example each, are in [references/](references/). Ask for a change later ("add a refund class linked to payment") and the skill edits the model and writes the page again. By default both files go to `./uml/`; name a file or a folder to put them elsewhere.

## The page

See [Pages](../../README.md#pages) in the plugin's README: levels of detail, highlighting, legend, table, light and dark, and review with comments in AskStage.

## Example

```
Draw the class diagram of this domain layer: <paste the TypeScript classes>
```

To write a page from a model yourself, from the plugin's root:

```
python3 shared/scripts/artifact_page.py orders.sequence.uml.json
python3 skills/uml/scripts/from_sequence.py orders.sequence.uml.json   # a communication model from a sequence model
```

## Requirements

`python3` (3.8 or later, standard library only). The graph diagrams load their layout library from a CDN when the page opens; offline they fall back to a simple grid and say so. The sequence diagram needs no library.

<!-- performance:start -->
## Performance

Each measured type against the same prompts without the plugin: the medians of its test cases, added up. Tokens count input, cache and output; time is wall-clock; cost is in USD. A type reading "not measured" was validated by a person on a sample page.

| Type | Tokens (without → with) | Time (without → with) | Cost per run (without → with) | Plugin version | Date |
|---|---:|---:|---:|---|---|
| `uml-activity-diagram` | not measured | not measured | not measured | 1.0.0 | validated 2026-12-23 |
| `uml-class-diagram` | 2,779,257 → 401,875 (-85.5%) | 1490.9 s → 152.3 s (-89.8%) | $4.64 → $1.03 (-77.9%) | 0.3.0 | 2026-11-18 |
| `uml-communication-diagram` | not measured | not measured | not measured | 0.9.0 | validated 2026-12-01, derived from [`uml-object-diagram`](../uml/README.md) |
| `uml-component-diagram` | not measured | not measured | not measured | 1.0.0 | validated 2026-12-23 |
| `uml-composite-structure-diagram` | not measured | not measured | not measured | 1.0.0 | validated 2026-12-23 |
| `uml-deployment-diagram` | not measured | not measured | not measured | 1.0.0 | validated 2026-12-23 |
| `uml-interaction-overview-diagram` | not measured | not measured | not measured | 1.0.0 | validated 2026-12-23 |
| `uml-object-diagram` | not measured | not measured | not measured | 0.5.0 | validated 2026-11-19, derived from [`uml-class-diagram`](../uml/README.md) |
| `uml-package-diagram` | not measured | not measured | not measured | 0.5.0 | validated 2026-11-19, derived from [`uml-class-diagram`](../uml/README.md) |
| `uml-sequence-diagram` | 3,461,153 → 474,450 (-86.3%) | 1529.8 s → 210.5 s (-86.2%) | $5.21 → $1.21 (-76.8%) | 0.6.0 | 2026-11-30 |
| `uml-state-machine-diagram` | not measured | not measured | not measured | 1.0.0 | validated 2026-12-23 |
| `uml-timing-diagram` | not measured | not measured | not measured | 1.0.0 | validated 2026-12-23 |
| `uml-use-case-diagram` | not measured | not measured | not measured | 0.7.0 | validated 2026-12-01, derived from [`uml-class-diagram`](../uml/README.md) |
<!-- performance:end -->
