## Context

The change follows `unify-artifacts-for-askstage`, which gives this plugin its page, assembler and AskStage review. The board needs what the diagrams do not: editing, saving, Italian labels and several views.

## Decisions

- **Rename this repository, import the other.** The issues, pull requests and archive here are cited by number in the specs; `artifacts` was this repository's first name. pm-artifacts brings files, not history. Rejected: a new empty repository, which orphans the issues.
- **One plugin, not two in one repository.** Every type shares the page, the themes and the recorded theme; two plugins would ship them twice.
- **Editing is an optional part of the page** in files of its own, named by the type's metadata. A diagram page does not carry it. Rejected: a second runtime.
- **The model stays the truth.** An edit builds a new model; Save publishes the document regenerated from it; the answer to AskStage carries the edits as data. One script reads back both a saved page and an answer, checks ids and values, and prints what changed.
- **Approve applies the viewer's edits; asking for changes applies them too**, and the agent then works on the comments.
- **Language per model** for the board (`meta.lang`, Italian or English); the diagrams stay in English. Shared words come from one dictionary.
- **No theme recorded** is handled as for every other type.
- **The process is this repository's**: OpenSpec, one visual review, no evaluation unless asked.

## What the shared page gains

- **Views in place of a drawing**: tabs routed by hash, a strip for figures and filters, no zoom or pan.
- **Always editable**: an editable page has no edit mode to turn on. Save shows only where the host can save; elsewhere the page says that changes are a simulation and offers to copy them.
- **Changes tab**: the editing part, not the type, supplies the list of changes, each with its undo.
- **Panel**: tabs supplied by the type, which may name the one open at start on a wide window, a pick card whose content the type draws, picking by key from any element.
- **Answer**: a type adds its edits to the value; the page compares, adopts and locks them as it does the comments.
- **Redraw** keeps the control in use and the focus.
- **Words** of the bar, the panel and the decision in Italian and English.
- **Fixed ids** on every style, script and model block, so that Save regenerates the document from its parts.
- **Metadata** `edits`: per kind, the list of the model and the fields that can change; the page and the read-back script read the same entry.

## Token roles

None added or changed.

## Risks

- Reference material with client data sits beside pm-artifacts, untracked: only tracked files are copied, by name.
- The board is a page of tables and timelines, not one drawing: if the shared bar and panel do not hold its views, the page gets a named slot for them, not a second shell.
