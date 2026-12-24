---
name: visual-contract
description: "The visual design of the artifacts plugin and the two guarantees it must keep: visual coherence among artifact types, and a themable UI with a light/dark switch. Holds the role vocabulary (token names), the default theme, the drawing rules, and the checkable invariants. Use when designing, building or reviewing anything that affects how an artifact looks: an artifact skill or template, the shared style source, tokens, a theme, light or dark mode, the mode switch. Also use to decide which token, color, font, corner or line weight to use, to check a proposal, to self-check before a hand-off, and when asked whether artifacts are coherent, themable, or work in dark mode."
---

# Visual contract

The plugin promises two things about every artifact it produces, whatever its type (WBS, Gantt, UML, ERD, BPMN, any diagram):

1. **Visual coherence**: the artifacts look like one family.
2. **Themable UI with a light/dark switch**: the look can be replaced as a whole, and every look works in light and in dark.

Both promises fail quietly. One skill with its own shade of blue, or one template tested only in light mode, is enough, and nobody notices until two artifacts sit side by side. The invariants below turn the promises into things that can be checked on files and on rendered output.

## The design

The look itself is defined in `references/` and in the plugin's theme files:

| File | Holds | Read it when |
|---|---|---|
| `references/design.md` | The principle, the role vocabulary (every token and what it is for), how each role is drawn, type, geometry, status marks, fixed notation shapes, and the map of roles across artifact types | building or reviewing anything visual; deciding which token to use; adding an artifact type |
| `plugins/artifacts/shared/themes/default.css` (in the plugin, not in this skill) | The default theme: every token's value, light and dark, and the fonts it loads | you need a value, or the shape a theme must have |
| `plugins/artifacts/shared/themes/alt.css` (in the plugin, not in this skill) | A second complete theme, unlike the default in every group of tokens | checking that the plugin is themable (VC-4) |

In short: structure carries the meaning. A header band (a pale tint of the group color) names a work package, a class, a table and a pool alike, and the body stays plain. A group color says what a node belongs to, and a zone shows the group as an area; one mark color says what is critical or under discussion, and highlights what the viewer points at; a chip tells the kind of a key. Artifacts are built for Artifact pages first.

## Invariants

**VC-1: one style source.** Every artifact skill takes color, typography, spacing, stroke, shape and elevation from the plugin's single shared style source. No artifact skill, template or example carries a literal style value (a hex, rgb or hsl color, a font family, a fixed size) outside that source. A second source, however small, is where the family starts to split.

**VC-2: semantic tokens.** Tokens are named for the role they play (`--surface`, `--ink`, `--mark`, `--status-done`, `--group-2`), not for how they look (`blue-500`, `gray-dark`). Artifact skills reference only the names in the role vocabulary of `references/design.md`. A role name stays true when the theme changes; an appearance name becomes a lie in the first dark mode.

**VC-3: same role, same look.** A role that two artifact types share (node, header band, zone, chip, connector, status mark, group, mark, highlight, legend, details table) is drawn the same way in both, by the formulas and rules of `references/design.md`. A new artifact type reuses existing roles before adding one, and gets its column in the role map. A new role is added to the vocabulary and to every theme, never to one skill.

**VC-4: themable.** A theme is a complete set of token values and nothing else. Applying another theme needs no edit to an artifact skill, a template or the artifact's content. The default theme is one theme among others, not a special case the code depends on.

**VC-5: light and dark.** Every theme defines both modes for every color token. Every artifact is complete and legible in both: nothing disappears, nothing keeps the other mode's color, and text against its background reaches a contrast ratio of 4.5:1 (3:1 for large text and for the lines and shapes that carry meaning). The pairs to check are listed at the end of `references/design.md`.

**VC-6: the switch.** An interactive artifact (a page the viewer opens) opened on its own carries a visible light/dark switch (the "Dark mode" toggle), starts from the viewer's system preference, and applies the choice to the whole artifact. The switch's on, off and keyboard-focused states are told apart in every theme and mode. Inside AskStage, as a question page, the board's mode applies to the whole artifact and the toggle is hidden. A static artifact (an image placed in a document) takes the mode as a render parameter, and both modes come from the same source without editing it.

## What is defined where

This skill defines the look and the invariants. The plugin's files implement them, and the plugin's `plugins/artifacts/shared/themes/` is the single source of every token value and font family (VC-1 applies to this skill too): this skill holds no copy of a value, so the values live in one place. `default.css` is the default theme and `alt.css` the alternate one; a project may supply a theme of its own with the same token set. The vocabulary of tokens is the table in `references/design.md`; a structural test compares it with `default.css`.

The specs under `openspec/specs/` are authoritative for the mechanism: where the style source lives, the theme file format, how a project overrides a theme, how the switch is built. Read them before checking. Where no spec covers the mechanism yet, check the invariants against what the change under review proposes, and say in the result that the mechanism is not specified.

A spec or a change may make an invariant stricter. None may weaken one, and none may change the design in `references/` on its own: a change to the principle, the vocabulary or the default values is a decision for the user, raised as such.

## How to check

Run both parts. The static scan finds what was written wrong; the render matrix finds what looks wrong.

**Static scan** (VC-1, VC-2, VC-3, VC-4):

1. Locate the shared style source from the specs or the change.
2. Search every artifact skill, template and example outside it for literal style values: color literals, font family names, fixed sizes. Each hit is a VC-1 finding unless it is content (for example a hex code inside a user's sample data) or a size the design fixes (the type sizes and the notation rules in `references/design.md`).
3. Read the token names: a name outside the role vocabulary, or an appearance name, is a VC-2 finding.
4. For each role used by more than one artifact type, compare how it is drawn with the formulas in `references/design.md`: a difference is a VC-3 finding. So is an artifact type missing from the role map.
5. Search for the default theme's name or values referenced from an artifact skill: a hit is a VC-4 finding.

**Render matrix** (VC-3, VC-4, VC-5, VC-6): lean by rule. Validation time is a cost; render what an invariant needs and nothing more.

- **Browser: Chrome only.** Pages are rendered in Google Chrome (headless, through a browser driver such as Playwright with the `chrome` channel). No other browser, no touch emulation: their absence is not a gap and is never reported as `not verified`.
- **Core: eight renders.** Two artifact types (the one the change affects and one it does not touch), each in the default and the alternate theme, each in light and dark, at desktop width. If only one artifact type exists, render it and say that cross-type coherence is not verified.
- **Narrow width:** one render of the affected type at 400px, default theme, light, only when the change's spec speaks of narrow widths.
- **Interactions** (highlight, keyboard, links, view switches, sticky parts): each checked once, default theme, light; repeat in dark only when the interaction changes colors.
- **The mode switch (VC-6):** operate it in the default theme and capture on, off and focused in light and dark; in the alternate theme one capture that the switch changes the mode. When the change touches the page or the question mode, one capture inside AskStage (a simulated board) per mode shows the board's mode applied and no toggle.
- **Types the change does not touch:** when shared code changed, a deterministic comparison (the serialized drawing before and after) is the evidence; no screenshot per fixture.

What each render shows:

- Side by side across types: shared roles look the same, status marks keep their shapes, notation shapes are intact, no text is under 10.5px (VC-3).
- Across themes: the artifact changed by switching the theme only (VC-4).
- Across modes: complete and legible; measure contrast for text and meaning-carrying lines only when in doubt (VC-5).
- For an interactive artifact: the starting mode follows the system preference and no part stays behind when the switch is operated (VC-6).

Save each render under the run's folder in `_agents_workspace/` and cite it. If nothing in the session can render the medium, the result for the invariants that need a render is `not verified`. Never report an unrendered artifact as passing.

## Reporting a result

One line per invariant, with evidence a reader can open:

```
VC-1  fail          plugins/artifacts/skills/wbs/templates/page.html:42  literal color #1f6feb
VC-2  pass
VC-3  fail          renders/wbs-default-light.png vs renders/uml-default-light.png  node border differs
VC-4  pass
VC-5  not verified  no renderer available for SVG in this session
VC-6  pass          renders/wbs-switch-dark.png
```

A result is `pass`, `fail` or `not verified`. The overall verdict is `pass` only when every invariant is `pass`; any `not verified` makes it `incomplete`, which is reported as such and is not a pass.
