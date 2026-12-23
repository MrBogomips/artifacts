## Context

A spike patched `shared/page/` and showed the same seven drawings, byte for byte, in the new page. AskStage's page contract: a sandboxed frame with an opaque origin; messages `ready`, `state`, `answer`, `size`, `closed`; an answer counts only from the person's click; no storage; scripts from three CDNs; Google Fonts blocked.

## Decisions

**D1. The host is detected, not configured.** The page posts `ready` to its parent; only a parent that answers with an AskStage `state` turns the question mode on (`body.on-board`). Everywhere else (a file, a published page) nothing changes. Messages are accepted from the parent window only.

**D2. The answer** is `{decision: "approve"|"changes", comments: [{key, element, text}]}`, at most 15 comments of 600 characters, summary "Approved, 2 comments". `key` is stable and refers to the model: `node:<id>` or `link:<id>`, with the model's own names and ids. A connector without an id is `link:<from>-><to>`, with `#2` for a second one. The page never says "Confirmed" before the board's state holds the answer.

**D3. Theme in AskStage.** The board gives the mode and the neutral values: `--canvas` from `surface`, `--surface` from `ground`, `--ink` from `text`, `--ink-2` from `muted`, `--grid` from `line`, `--node` from `ground` in light and `surface` in dark. A token the board drops goes back to the theme's value. Fonts and geometry stay the theme's, because text is measured to lay the drawing out.

**D4a. Controls on a board.** Inside AskStage the page's controls take the board's look (quiet buttons, ink ring, mono labels, its radii and fonts) through run-time `--ask-*` properties, in one section of `page.css`; the drawing takes the board's faces too and is drawn again when they change, since it is measured in them; the standalone page does not change. Type follows the board's three sizes (15, 13, 11.5px). Asked by the person after two manual reviews in AskStage.

**D4. Layout.** Page height is the window's: bar, drawing, optional panel, decision bar (AskStage only). The drawing opens fitted, never under 60%; pan, wheel and pinch act inside the frame. The panel docks at the right and below 620px at the bottom. The shell's zoom scales the whole page, controls included, so the drawing keeps zoom controls of its own on a board: to read a small drawing nobody has to enlarge the bar.

**D5. One `uml` skill.** `skills/uml/` holds `scripts/<type>_model.py`, `assets/<type>.js`, `assets/<type>.json` and `references/<type without uml- prefix>.md`. The assembler finds a type by its asset file in any skill. `SKILL.md` holds the common steps and a table that routes a request to one reference; the reference holds how to model from each source and the format, so a request reads two files, as before.

**D6. Type metadata** (`assets/<type>.json`): `summary`, `models` (file suffix, for example `.usecase.uml.json`), `scripts` (names resolved in `shared/libraries.json`, which pins URL and digest once), `shared`. The longest matching suffix wins, so `.uml.json` is the class diagram.

**D7. One command**: `artifact_page.py <model> [--theme] [--out] [--type]`. No theme named and none recorded: exit 3 with a pointer to `theme-choice.md`, nothing written. The old `--model` form keeps working.

**D8. Words.** Detail levels: "All details", then what the type leaves out, then "Names only", keys 1 to 3. Switches: Replies `R`, Notes `N`, Dependencies `D`, Referenced `K` (it was `R`, which is Replies elsewhere). Tables: "Relationships" for structure, "Messages" for interaction, columns From, Kind, To first; number column "No.". Legend sections: "Nodes", "Relationships" or "Messages", "Groups", "Marks". Counts: groups, nodes, connectors, correct plurals.

**D9. Validators** share `shared/scripts/model_checks.py`; error messages do not change. **Renderers** share helpers and a driver in `shared/uml/`. The ERD layout stays separate: merging it risks layout changes for about 65 lines.

## Rejected

- A `--host askstage` flag: two variants of every page to test and to explain.
- Renaming model fields (`packages`, `boxes`, `subjects`): each is UML's own word, and files in use would break.

## Token roles

None added or changed.
