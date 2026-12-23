## Why

A page produced today cannot answer a question in AskStage: it never says it is ready, so the board reports that it did not start. It also repeats the board's zoom and theme controls, opens at full size with the drawing cut off, and keeps the legend and the table out of sight. Behind the pages, seven artifact skills repeat about half of their text, their validators and renderers copy helpers, and two UML diagrams with the same name overwrite each other's page. Seven more types are planned: the cost of the copies would double.

## What Changes

- **One page, two hosts.** A page works on its own, as today, and as a question page in AskStage, with no option to set. In AskStage it says it is ready, follows the board's mode and neutral colors, lets the person comment on any element, and hands over one decision with the comments, each tied to an element of the model.
- **Page layout.** One compact bar, the drawing fills the page and opens fitted, one side panel for the picked element, the legend and the table.
- **BREAKING: one `uml` skill** replaces the six `uml-*-diagram` skills; `erd` stays. Type names, model formats and model file names do not change, so existing model files stay valid.
- **One command.** The assembler takes the type from the model's file name, the theme from the project's record and writes the page beside the model under a name that cannot collide (`shop.usecase.uml.json` gives `shop.usecase.uml.html`).
- **Shared code.** One validator module, one graph-diagram driver, one pinned layout library entry, one test helper.
- **Same words for the same thing** across types: view options, keys, table headers, legend titles, counts.
- **Lighter process.** Exploration and performance evaluation run only when the person asks. A new type is gated by its visual review and by the person's validation of a sample page.

This change is a major refactoring of the existing skills. The person decided that it runs no performance evaluation; the last adopted figures stay, marked with the plugin version they were measured on.

## Capabilities

### New Capabilities
- `question-page`: an artifact page as a question page in AskStage.
- `uml-skill`: the single UML skill, its types and its command.

### Modified Capabilities
- `artifact-page`: layout, toggle, zoom, details table, legend card, shortcuts, head strip, page from a model.
- `project-theme`: the assembler reads the recorded theme; the pointer to the shared text.
- `skill-evaluation`, `skill-exploration`, `skill-derivation`: on request only; validation as the default gate; documentation per type.
- `erd-artifact`, `uml-class-diagram-artifact`, `uml-object-diagram-artifact`, `uml-package-diagram-artifact`, `uml-sequence-diagram-artifact`, `uml-use-case-diagram-artifact`, `uml-communication-diagram-artifact`: harmonized labels and the skill that serves them.

## Visual contract

- **VC-1** kept: the page takes neutral values from the board at run time, as values of existing tokens; no literal enters a skill.
- **VC-2, VC-3** kept: no token added; the drawing of every type is unchanged, checked by comparing the serialized drawing of every fixture.
- **VC-4** kept: the board's neutrals override token values, as a theme does.
- **VC-5** kept: group, key, status and mark colors stay the theme's, in the board's mode.
- **VC-6** changed, with the person's approval: on its own a page keeps its toggle; inside AskStage the board's mode applies and the toggle is hidden.

## Impact

`shared/`, `skills/`, `tests/`, `evals/kpidoc.py`, manifests (1.0.0), README, the development harness.
