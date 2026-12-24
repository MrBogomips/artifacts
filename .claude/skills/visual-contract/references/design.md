# The visual design

The look every artifact of the plugin shares. Decided on 2026-11-17 from three explored directions, then aligned the same day with the reference ERD page the user preferred: pale header bands on plain nodes, a tinted zone per group, colored key chips, grey ink and connectors on a cool grey ground, system fonts, rose for the element under discussion. The first design (navy ink, solid bands, a geometric display face) lives on as the alternate theme.

The palette, the fonts and the geometry are in the plugin's `plugins/artifacts/shared/themes/default.css`, and only there. This file says what each token is for and how the roles are drawn.

## Contents

1. [Principle](#principle)
2. [Target medium](#target-medium)
3. [Roles and tokens](#roles-and-tokens)
4. [How a role is drawn](#how-a-role-is-drawn)
5. [Type](#type)
6. [Geometry](#geometry)
7. [Status marks](#status-marks)
8. [Notation shapes are fixed](#notation-shapes-are-fixed)
9. [The same roles in each artifact type](#the-same-roles-in-each-artifact-type)
10. [Making a theme](#making-a-theme)

## Principle

**Structure carries the meaning.** A header band names every node that has a name over content: a work package, a class, a table, a pool. The band is a tint of the node's group color with ink text, and the body under it stays plain. A reader who has learned one artifact type can read the next, because a WBS work package, a UML class and an ERD table are the same object.

Color has three jobs and no others. A **group** color says what a node belongs to (a workstream, a lane, a bounded context); a **zone** draws the same belonging as an area that contains the nodes of one group. The **mark** color says what is critical or under discussion: the critical path, a milestone, today, the element the viewer points at. A **key** color tells the kind of a small chip (primary, foreign, unique, stereotype). Decoration gets no color.

## Target medium

Artifacts are built for Artifact pages first. The rules that follow from that medium:

- Every color is a token with a light and a dark value, in the shape of the theme files in `plugins/artifacts/shared/themes/`: light on `:root`, dark under the system preference, dark again under an explicit choice. A value that is not a color (a length, a mix, an opacity) is one value for both modes. No component rule holds a literal color.
- The page sets `body { background: var(--canvas); color: var(--ink) }`. The host paints its own ground behind the page, so a transparent body shows the wrong theme.
- The page is one compact bar, the drawing and at most one side panel, at the height of the window. The page body never scrolls sideways. The drawing sits in its own scrolling frame and opens fitted to it, never enlarged and never under 60% of its drawn size; after that only the viewer's own zoom scales it.
- Text in a drawing is 10.5px or larger at drawn size.
- A theme names system font stacks, or loads web fonts from Google Fonts only; every font token has a fallback stack. A theme with system fonts only makes no font request. No script library is needed to draw; shapes are inline SVG.
- On a page opened on its own, the light/dark control is a two-state toggle labelled "Dark mode"; inside AskStage the board's mode applies and the toggle is hidden. With no stored choice it shows the viewer's system preference; turning it on or off sets `data-theme="dark"` or `data-theme="light"` on the root element. The theme files keep their system-preference block, so a page without script still follows the system. The toggle's track is `--grid` when off and `--accent` when on, its thumb is `--node` with a `--line` outline, and keyboard focus draws a 2px `--mark` ring offset 2px, so on, off and focused are told apart by position, by a color that reaches 3:1 against `--surface`, and by the ring. A page's view options reuse the toggle's roles: a switch is a small copy of the toggle (a 30 by 18 track in place of 38 by 22, with 12px text), and a choice is a row of segments, the selected one on an `--accent` ground with `--node` text and the others on `--grid` with `--ink` text, every segment outlined in `--line` and focus drawn as the same ring.
- Inside AskStage the page's controls (bar, panel, fields, decision) take the board's look from the tokens it sends, through run-time `--ask-*` properties with the theme's tokens as fallbacks, in the board's three type sizes (15px text, 13px small controls, 11.5px mono labels). The drawing takes the board's fonts and keeps its roles and sizes, and its zoom controls stay in the bar.
- The side panel is on `--surface` with a `--grid` border and shows the picked element, the legend or the details table. The legend explains every notation, line kind, chip and group the drawing uses, drawn with the same roles; the table lists the drawing's connections, linked to the drawing by highlighting. The panel docks at the right, and at the bottom below 620px; the table scrolls inside it.

## Roles and tokens

An artifact skill references these names and no others. A need that none of them covers is a missing role: add it here and to every theme, never to one skill.

| Token | Role |
|---|---|
| `--canvas` | The page ground. |
| `--surface` | The panels: the frame a drawing sits on, the bar, the side panel, the ground of a zone before its tint. |
| `--node` | The body of a node. |
| `--ink` | Primary text. |
| `--ink-2` | Secondary text: sublabels, identifiers, multiplicities, edge labels. |
| `--line` | Connectors and neutral borders. |
| `--grid` | Gridlines and hairlines that organize but carry no meaning. |
| `--neutral` | The group color of a node that is outside every group of a diagram that has groups (an external system, a client, an ungrouped table). |
| `--accent` | The group color of a node when the diagram defines no groups; the toggle's on track. |
| `--mark` | Critical path, milestone, today, an emphasized edge, the highlighted element, the keyboard focus ring. One of the first three per drawing: the role map says which. |
| `--band-ink` | Text on a header band: the ink color when bands are pale, an inverted color when they are solid. |
| `--status-done`, `--status-active`, `--status-risk`, `--status-late`, `--status-todo` | The five states of a work item. Always with their shape, never color alone. |
| `--group-1` … `--group-5` | Categorical groups, assigned in order of first appearance. A drawing may have up to sixteen groups: the five colors cycle from the sixth group, and every zone carries its label, which tells two zones of one color apart. More than sixteen: merge groups or split the drawing. |
| `--key-primary`, `--key-foreign`, `--key-unique`, `--key-stereotype` | The text of a chip; its ground is the same color mixed into `--node`. The first three are an ERD column's keys; the fourth is a UML stereotype. A chip carries its color in `--k`, as a node carries its group in `--c`. |
| `--font-display`, `--font-body`, `--font-data` | Titles; labels; identifiers, numbers and code. |
| `--radius`, `--stroke`, `--arrowhead`, `--panel-radius`, `--zone-radius` | Node corners; line weight; arrowhead length (also the unit of a drawing's spacing); the boxes of the page; the corners of a zone. |
| `--fill-mix`, `--stroke-mix`, `--band-mix`, `--bar-mix`, `--lane-mix` | How much of a node's group color goes into its body, outline, header band, the unfinished part of a schedule bar, and a lane header. |
| `--zone-mix`, `--chip-mix`, `--highlight-mix` | How much of a group color goes into its zone's ground; how much of a chip's color goes into its ground; how much of `--mark` goes into the ground of a highlighted row. |
| `--dim` | Opacity of the nodes and connectors that are not highlighted while one element is. |

## How a role is drawn

A shape names its role; the tokens decide how it looks. A node takes its group from a custom property set on it or on an ancestor: `--c: var(--group-2)`. With none set it falls back to `--accent`. A diagram that defines groups gives every node outside them `--neutral`, so an ungrouped node cannot be mistaken for the first group; a diagram that defines none draws every node in `--accent`.

These formulas are normative. They are what makes one theme file restyle every artifact:

```css
/* node body, outline, header band */
.node      { fill: color-mix(in oklab, var(--c, var(--accent)) var(--fill-mix), var(--node));
             stroke: color-mix(in oklab, var(--c, var(--accent)) var(--stroke-mix), var(--line));
             stroke-width: var(--stroke); }
/* the outline drawn again over a header band (no fill), and the line under the band */
.node-outline, .node-rule { fill: none;
             stroke: color-mix(in oklab, var(--c, var(--accent)) var(--stroke-mix), var(--line));
             stroke-width: var(--stroke); }
.band      { fill: color-mix(in oklab, var(--c, var(--accent)) var(--band-mix), var(--node)); }
.band-text { fill: var(--band-ink); }

/* a node outside every group of a diagram that has groups: the same node with a dashed outline */
.node.ungrouped, .node-outline.ungrouped { stroke-dasharray: 5 3; }

/* a row of a header-band node: a hairline above it, inset from the outline, and a ground that is
   tinted when the row is highlighted */
.row-sep   { stroke: var(--grid); stroke-width: 1px; }
.row-bg    { fill: transparent; }
.row.hl .row-bg { fill: color-mix(in oklab, var(--mark) var(--highlight-mix), var(--node)); }

/* zone: an area that holds the nodes of one group, with its label; its corners are --zone-radius,
   set on the shape by the primitive, as node corners are set from --radius */
.zone       { fill: color-mix(in oklab, var(--c, var(--accent)) var(--zone-mix), var(--surface));
              stroke: var(--c, var(--accent)); stroke-width: var(--stroke); }
.zone-label { fill: var(--c, var(--accent)); font: 700 12px var(--font-body);
              letter-spacing: .08em; text-transform: uppercase; }

/* chip: a small tinted label; --k is one of the key tokens */
.chip       { fill: color-mix(in oklab, var(--k) var(--chip-mix), var(--node)); }
.chip-text  { fill: var(--k); }

/* schedule bar: the unfinished part is a tint, the finished part is the full group color */
.bar       { fill: color-mix(in oklab, var(--c, var(--accent)) var(--bar-mix), var(--node));
             stroke: var(--c, var(--accent)); stroke-width: var(--stroke); }
.bar-done  { fill: var(--c, var(--accent)); }

/* lane header */
.lane-head { fill: color-mix(in oklab, var(--c, var(--accent)) var(--lane-mix), var(--node)); }

/* connector, and the emphasized variant */
.edge      { fill: none; stroke: var(--line); stroke-width: var(--stroke); }
.edge-head { fill: var(--line); }
.edge.mark { stroke: var(--mark); stroke-width: calc(var(--stroke) + 0.75px); }
.edge.mark ~ .edge-head { fill: var(--mark); }

/* connector, dashed variant: the same line with a longer dash pattern than a boundary's, for a
   weaker tie (an ERD referenced relationship, a UML realization or dependency); it combines with
   .mark */
.edge.dashed { stroke-dasharray: 7 5; }

/* notation marks at a connector's end (an ERD's bars, crow's foot and ring, a UML open arrowhead):
   the line role, with round caps; a hollow mark (the ERD ring, a UML triangle or diamond) is
   filled with the node color */
.notation      { fill: none; stroke: var(--line); stroke-width: var(--stroke); stroke-linecap: round; }
.notation-ring { fill: var(--node); stroke: var(--line); stroke-width: var(--stroke); }

/* highlight: while the viewer points at an element, it and what it connects take the mark color,
   and everything else dims. The connector group carries .hl, so its line, its marks and its head
   all follow */
.hl .node-outline, .edge-group.hl .edge, .edge-group.hl .notation, .edge-group.hl .notation-ring
               { stroke: var(--mark); stroke-width: calc(var(--stroke) + 0.75px); }
.edge-group.hl .edge-head { fill: var(--mark); }
.hovering .edge-group:not(.hl), .hovering .edge-label:not(.hl), .hovering .node-group:not(.hl)
               { opacity: var(--dim); }

/* keyboard focus on a node of a drawing: the toggle's ring (2px --mark, offset 2px), drawn as an
   outline shape because SVG has no outline offset */
.focus-ring { fill: none; stroke: var(--mark); stroke-width: 2px; visibility: hidden; }
.node-group:focus-visible .focus-ring { visibility: visible; }

/* a boundary around nodes that belong together */
.boundary  { fill: color-mix(in oklab, var(--ink) 3%, var(--surface));
             stroke: var(--line); stroke-width: var(--stroke); stroke-dasharray: 5 4; }

/* status mark: --s is one of the five status tokens */
.status      { fill: var(--s); }
.status-open { fill: var(--node); stroke: var(--s); stroke-width: 1.5px; }

/* a label that crosses lines keeps a halo of the surface behind it */
.edge-label { fill: var(--ink-2); paint-order: stroke; stroke: var(--surface); stroke-width: 3px; }
```

A node with a header band is drawn in this order: body, band (rounded on its top corners only), the line under the band, then the outline again with no fill, so the outline stays crisp over the band. The text on the band is left-aligned and centered vertically. A node with no body rows (a class with no members) is its band alone: 34 high, rounded on all four corners, with no line under it and no empty strip below.

Every header-band node has the same proportions, whatever the artifact type: a band 34px high, body rows 24px high, the title 12px from the left edge, chips and row hairlines 8px from it, row content 10px from each side, 4px under the last row. A chip is 16px high. The shared header-band primitive owns these sizes; an artifact skill places its rows with it and never sets its own.

A zone has room for its label above its nodes and an even padding at the other sides; the nodes of its group lie inside it and no other node does. The shared zone primitive owns the label's place.

## Type

| Use | Face | Size and weight |
|---|---|---|
| Page and figure titles | `--font-display` | 600 |
| Node label | `--font-body` | 12px, 500; a name over a sublabel is 600 |
| Label in a small node | `--font-body` | 11.5px, 500 |
| Sublabel, edge label, legend | `--font-body` | 10.5px, 400 to 500 |
| Text on a header band | `--font-body` | 13px, 700 |
| Text on a folder tab | `--font-body` | 12px, 600 |
| Table column, class member name | `--font-body` | 12px, 400; a primary key 600 |
| Column type, identifier, code, effort, multiplicity, week label | `--font-data` | 11px, 400, tabular numerals, `--ink-2` |
| Chip | `--font-body` | 10.5px, 700, letter-spacing 0.03em |
| Nullable marker | `--font-data` | 10.5px, italic, `--ink-2` |
| Zone label | `--font-body` | 12px, 700, uppercase, letter-spacing 0.08em |

An abstract class name is italic. Nothing is smaller than 10.5px. The default theme names system font stacks and loads nothing; the alternate theme loads Space Grotesk and Inter from Google Fonts.

## Geometry

- Node corners are `--radius`. A schedule bar uses the smaller of `--radius` and 7px; a chip and a legend swatch the smaller of `--radius` and 4px. A zone's corners are `--zone-radius`.
- Lines are `--stroke`. An emphasized line adds 0.75px.
- Connectors are orthogonal: horizontal and vertical runs with square turns. They end in a filled head `--arrowhead` long and 0.9 times that wide, following the last segment.
- Where a horizontal run of a connector crosses a vertical run of another connector, it hops: a semicircle of radius 0.4 times `--arrowhead`, bulging upward, part of the same path, so it keeps the connector's dash, color and highlight. A crossing nearer than `--arrowhead` to a bend or to a node end does not hop, and connectors that only meet at a shared end do not hop. Only horizontal runs hop, so two connectors never both jump at one point.
- A lifeline is not a connector: a message that crosses one does not hop, and messages of a sequence diagram never cross each other because each has its own row, so line hops are not used there.
- No connector runs through a zone's label: a type's layout keeps the room of the label (the top left of the zone, 16 across and 20 down) clear, moving a run past it, so the label needs no halo.
- Shapes sit on a grid: shared baselines, even gaps. A connector label sits above the run it names, centered.
- The frame of the drawing and the side panel fill the page on `--surface`, parted by a `--grid` hairline. A box that stands inside them (a notice, a card) has `--panel-radius` corners at most.

## Status marks

The state is in the shape as well as in the color, so it survives a grayscale print and a color-blind reader.

| State | Shape | Token |
|---|---|---|
| Done | filled disc | `--status-done` |
| In progress | ring, right half filled | `--status-active` |
| At risk | filled triangle, point up | `--status-risk` |
| Late | filled square | `--status-late` |
| Not started | empty ring | `--status-todo` |

A status mark is about 9px across. A legend lists the five whenever status marks appear.

## Notation shapes are fixed

A design sets stroke, fill and type. It never changes a shape that a notation defines.

- **BPMN**: an event is a circle (an end event's line is 2.6 times `--stroke`); a task is a rectangle with rounded corners, at least 6px whatever `--radius` is; a gateway is a diamond, with its marker inside.
- **UML**: six relationship kinds, each with its own line and end. Generalization is a hollow triangle at the parent on a solid line; realization is the same triangle on a dashed line; composition is a filled diamond at the whole and aggregation a hollow diamond at the whole, both on a solid line; a navigable association end is an open arrowhead (two strokes, no fill) and a plain association has no mark at an end that is not navigable; a dependency is a dashed line with an open arrowhead at the supplier. Sizes derive from `--arrowhead` (u): the triangle is u long and 0.9u wide, a diamond 1.6u long and 0.9u wide, an open arrowhead u long and 0.9u wide; hollow shapes are drawn with `.notation-ring`, open ones with `.notation`. A generic class carries its type parameters in a dashed box on the band's top-right corner (the node body role, the dashed `.node-outline.ungrouped` stroke, overhanging the corner by half its height). A class has two compartments, attributes then operations, separated by a `.node-rule`; an empty compartment keeps half a row so the two stay distinguishable. An instance (object diagram) is the same header-band node with its title written `name : Class`, or `: Class` when it has no name, underlined as a static member is (`.t-static`); its rows are slots, `name = value` or `name : type = value`, the type and value in the data face; an enumeration literal instance is such a node with the stereotype chip and no rows. A link joins two instances with a solid line, no mark at an end that is not navigable and an open arrowhead at one that is. A package is a folder: a tab at the top left, one band high and as wide as its name and chips, in the band role and carrying the stereotype chips, its name set one step smaller than a band title (the folder tab text, 12px, 600, in the band ink), over a body that spans the node's width; the body is the node body role and lists the package's members, one row each, an interface or an enumeration marked by its keyword in the data face. A package that holds packages is the same folder with its body in the zone ground of its group (the `.zone` fill) and its children drawn inside; it is never drawn as a labelled zone. A package dependency is the dependency line, its `import`, `access` or `merge` keyword in guillemets as the label at the middle. **Interactions (sequence diagram)**, each shape drawn with existing roles and sized in u (`--arrowhead`): a participant is the header-band node (name in the band, stereotype chips, the type in one data-face row), an actor a stick figure (head u across, figure 3u tall, `.node-outline` strokes in its group color) with its name under it in the node label face; its lifeline is a dashed vertical line (`.lifeline`: the line role, the boundary dash). An activation is a narrow node (u wide, the node formula in the participant's group color), a bar nested on an active lifeline offset u/2 to the right. Messages are horizontal connectors, numbered, the number in the data face before the label: synchronous with the filled head, asynchronous with the open arrowhead, a reply and a create as the dashed variant with the open arrowhead (a create ends on the head it creates), a destroy an X of two `.notation` strokes 1.6u long ending the lifeline, a self message a loop 2u wide on the activation, a found message from a filled dot and a lost one into a filled dot (radius 0.4u, the connector head role). A combined fragment, an interaction use and the interaction's own frame are one frame (`.frame`: no fill, the line role; a `ref` filled with the node color): its tag a pentagon on the surface color with a line-role outline, the operator in the frame tag text (`.t-frame`: data face, 600, ink); operands are split by a dashed separator (`.frame-sep`), a guard is in brackets in the data face and the secondary ink; a nested frame is inset u inside its parent; a gate is where a message meets a frame's edge, its name beside the edge in the data face. A note is the node body role with a line-role outline and a corner of u folded (`.note`, the fold in `.notation`), a stereotype chip in the first row; a state invariant is a box with corners of half its height on the lifeline (`.state-box`). A box is the zone; a participant outside every box is neutral with a dashed outline. **Use cases (use case diagram)**: a use case is an ellipse (the node body role, the node outline in its subject's group color, the dashed `.node-outline.ungrouped` stroke and the neutral role when it is outside every subject of a model that has subjects, the accent role when the model has none) holding its name centred in the node label face, italic when abstract, with the stereotype chips above the name; its axes are the square root of two times the half sizes of its content block plus u/2, so no text leaves the outline, at least 10u wide and 4u high, its name wrapped at 24u into at most three lines. A use case with extension points holds, below its name, a `.node-rule` chord of the ellipse, the heading `extension points` and one row per point, in the data face, rows of the header band node's row height. An actor is a node of the graph, outside every subject, in the neutral role with a solid outline: in figure notation the sequence diagram's stick figure (one drawing shared by both types) with its name under it in the node label face, in box notation the header-band node with the `«actor»` chip and its stereotypes and no rows. A subject is the zone (one level, its name the zone label), taking the group roles in order of first appearance and cycling from the sixth. An association is a solid line with no mark and its multiplicities at the ends in the data face; include and extend are the package diagram's keyword dependency (dashed, open arrowhead at the included or the extended use case, the keyword `«include»` or `«extend»` in guillemets at the middle), an extend's condition in brackets after the keyword; a generalization of actors or of use cases is the hollow triangle at the parent on a solid line. A connector's end at a use case lies on the ellipse's outline, not on its bounding box. **Communication (communication diagram)**: a lifeline is the instance node (the header-band node, its title written `name : Type`, or the name alone, underlined, the stereotype chips in the band, no rows) and an actor the actor node of the use case diagram (one drawing shared by both types and the sequence diagram's figure); a link is the object diagram's link, a solid line with no mark and no name, a loop for a self link, with hops, its ends at an actor lying on the figure from the top and the sides; a box is the zone, taking the group roles in order of first appearance and cycling from the sixth, a lifeline outside every box of a model that has boxes neutral with a dashed outline. The messages of a link are drawn in one block beside the middle of the link: per direction and kind one short arrow parallel to the link (3u long) and pointing from sender to receiver, with the sequence diagram's ends (the filled head for a synchronous message, the open arrowhead for an asynchronous one, the dashed variant with the open arrowhead for a reply), and beside the arrow its messages' labels, one per line in number order: the sequence number, then the guard in brackets or the iteration as `*` and its text in brackets, in the data face and the secondary ink, then a colon and the message in the edge label face; a reply's label is its call's number, then a colon and its label. A block never covers a node, a zone label or another block.
- **ERD**: information engineering marks at each end of a relationship: a bar for one, a crow's foot for many, a ring for zero. The four cardinalities are two bars (`1`), ring and bar (`0..1`), bar and crow's foot (`1..*`), ring and crow's foot (`0..*`); the ring sits farthest from the table, the crow's foot nearest to it, and in `1..*` the bar sits outside the foot. A relationship is of one of two kinds: owned (identifying: the child exists only as part of the parent) is drawn solid, referenced (non-identifying: the child only points to the parent) is drawn dashed, in the `.edge.dashed` variant. A self-relationship is a loop on the table's right side. When a relationship names its joining columns, its ends sit inside those rows; ends that share a row are spread within it, at least a bar and its caps apart, and a row with more ends than one side can separate sends the extras to the other side of the table. An end of a relationship without joining columns sits on the straight part of a side, clear of the corner radius by the mark's reach. The grid fallback, used when the layout library is unavailable, spreads ends along the side instead. A connector runs straight out of a table for at least the length of the longest mark set, and two tables that face each other leave room for the marks of both ends and a visible run. Keys are chips in the order primary, foreign, unique; a nullable column shows the nullable marker before its type.

## The same roles in each artifact type

This is the coherence map. A new artifact type gets a column or a row here before it gets a skill.

| Role | WBS | Gantt | Component diagram | UML class | UML object | UML package | UML sequence | UML use case | UML communication | ERD | BPMN |
|---|---|---|---|---|---|---|---| --- |---|---|---|
| Node with header band (pale band, left title, 34 high, rows 24) | work package: title in the band, code and effort in the body | | | class: name in the band, attributes and operations (or literals) below, a `.node-rule` between the compartments | instance: `name : Class` underlined in the band, one row per slot below | package: the folder tab (a tab as wide as its name and chips, 34 high, in the band role, the name in the folder tab text one step under a band title) over a body whose rows are the package's members | participant head: name in the band, stereotype chips, the type in one data-face row; an actor is a figure with its name under it | actor in box notation: name in the band, the «actor» chip and any stereotypes, no rows | lifeline: `name : Type` underlined in the band, stereotype chips, no rows | table: name in the band, columns below | pool: name in the band |
| Plain node | task: code, title, status mark | | component, store, queue | | | | activation bar: a narrow node in the participant's group color, nested bars offset to the right | use case: an ellipse, its name centred in the node label face, chips above it, the extension points in the data face under a node rule; actor in figure notation: the sequence diagram's figure with its name under it | actor: the use case diagram's figure with its name under it (one actor node) | | task, event, gateway |
| Group color | workstream | workstream, on the bar | bounded context: a service and its store | package; a class outside every package: neutral with a dashed outline; no packages defined: accent | package, as the class diagram; an object outside every package: neutral with a dashed outline; no packages defined: accent | each package its own color, in order of first appearance, cycling from the sixth | box; a participant outside every box: neutral with a dashed outline; no boxes defined: accent | subject; a use case outside every subject (the model has subjects): neutral with a dashed outline; no subjects defined: accent; an actor: neutral with a solid outline, never inside a subject | box; a lifeline outside every box (the model has boxes): neutral with a dashed outline; no boxes defined: accent; an actor outside every box: neutral with a solid outline | schema area (a bounded context); a table outside every group: neutral with a dashed outline; no groups defined: accent | lane (a lane keeps `lane-head`) |
| Zone | | | bounded context | package: the classes of one package | package: the objects of one package | a package that holds packages: its body is the zone ground of its color and holds its children | box: the participants of one module, tier or organisation | subject: the use cases of one system boundary, its name the label; no actor inside | box: the lifelines of one module, tier or organisation, its label the zone label | schema area: the tables of one group | |
| Chip | code | | | stereotype, in `--key-stereotype` | stereotype, in `--key-stereotype`; an enumeration literal carries the enumeration chip | stereotype (model, profile), in `--key-stereotype` | stereotype of a participant or a note, in `--key-stereotype` | stereotype of an actor or a use case, and the «actor» chip of a box actor, in `--key-stereotype` | stereotype of a lifeline or an actor, in `--key-stereotype` | key: PK, FK, UK | |
| Mark | | critical path, milestone, today | the edge under discussion | | | | | | | | |
| Highlight | subtree | dependency chain, critical path | call path | class: it, its connectors and the classes at their other ends; a connector: it and its two classes | object: it, its links and the objects at their other ends; a link: it and its two objects | package: it, its dependencies and the packages at their other ends; a dependency: it and its two packages | participant: it, its lifeline, its messages and the participants at their other ends; message: it and its two participants; `ref`: it and the frame it names | actor or use case: it, its connectors and the elements at their other ends; a connector: it and its two ends | lifeline: it, its links, their messages and the lifelines at their other ends; message: its call path (the message, the messages it is nested in and those nested in it, their arrows, links and lifelines) | relationship: connector, both tables and joining rows | sequence flow |
| Details table | work packages | tasks and dates | interfaces | relationships: source, kind, target, roles and multiplicities in words | links: source, link name, target, roles in words | dependencies: client, kind, supplier | messages: interaction, number, from, message, to, kind, fragment | relationships: from, kind, to, multiplicities, condition and extension point in words | messages: number, from, message, to, kind, guard or iteration, reply | relationships: child, parent, kind, cardinality in words | |
| Status mark | on each task | beside each task name | | | | | | | | | |
| Data face | codes, effort | week labels | | types and parameters of members, defaults, multiplicities | slot types and values | member keywords (interface, enumeration) | message numbers, guards, frame tags, gate names, participant types | extension points, multiplicities | message numbers, guards, iterations | column types | |
| Connector | tree lines, no head | dependency, with head | call or data flow, with head and label | the six UML kinds, with notation ends and hops | link: a solid line, an open arrowhead at a navigable end, role names at the ends, a name at the middle, with hops | dependency: a dashed line, an open arrowhead at the supplier, the keyword of an import, access or merge at the middle, with hops | message: horizontal, numbered, with the UML ends, no hops; the lifeline is a dashed line | association: a solid line, no mark, multiplicities at the ends; include and extend: the dashed keyword dependency, an open arrowhead at the included or extended use case, the extend's condition in brackets after the keyword; generalization: a solid line, a hollow triangle at the parent; ends meet the ellipse outline; with hops | link: a solid line, no mark and no name, a loop for a self link, with hops; messages: short arrows beside its middle, the UML ends, the numbered labels stacked by the arrow | relation, with notation ends | sequence flow, with head |

The types below follow the same roles. An empty cell means the type does not use the role; highlight is always the element, its connectors and what is at their other ends; the chip is always a stereotype in `--key-stereotype` unless the cell says otherwise.

| Type | Node with header band | Plain node | Group color and zone | Connector | Details table | Data face |
|---|---|---|---|---|---|---|
| UML component | component: name, stereotypes and the component icon; a body only for ports | artifact, with its icon | the component that contains others: its zone; one outside: neutral, dashed | assembly (ball in socket), delegation with an open arrowhead, dashed dependency | relationships | port and interface names |
| UML composite structure | part: `name : Type`; the multiplicity is a chip | collaboration: a dashed ellipse | the classifier, then nested parts, as zones | plain connector, assembly, delegation, dashed role binding | relationships | multiplicities |
| UML deployment | deployment specification: its values as rows | node and device: a box with depth; artifact and component, with their icons | the node that holds others: its box is the zone ground | communication path with its protocol, dashed dependency and «manifest» | relationships | specification values, multiplicities |
| UML state machine | state: entry, do, exit and internal transitions as rows | pseudostates and final state: the notation's glyphs | composite state: a zone, its regions split by a dashed rule | transition: open arrowhead, `event [guard] / effect` | transitions | behaviors, history marks |
| UML activity | | action, object, signal, time event; control glyphs; pins on the edge | lane: `lane-head` and its color; interruptible region: a dashed boundary | control and object flow: open arrowhead, guard in brackets; the interrupting edge with its zigzag | flows | pins, object states, weights |
| UML interaction overview | participant heads inside an interaction in place | interaction or `ref` frame; control glyphs | | flow: open arrowhead, guard; messages inside keep the sequence diagram's ends | flows | message numbers |
| UML timing | lifeline: name in a band beside its states | | lifeline | state line or value band over the time scale; message between lifelines | states and messages | ticks, durations, constraints |
| Agile board | release card | story card, the area color on its edge | area of an epic: card edge, roadmap bar, filter; a sprint is a neutral zone, dashed for what is outside the sprints | | items, allocation per person and sprint | ids, estimates, dates, capacity |
| Risk board | | risk id on the matrix; a dashed outline when it occurred | threat level: its cell's ground, always with the status mark and the word or the score; an opportunity's level is the word only | from a risk to its target | register, reviews | ids, scores, dates |
| Roadmap | | initiative: a schedule bar with its status mark; milestone: a diamond | lane: its bars and its row; the lane a dragged bar would land on at the lane mix | | initiatives and milestones by lane | dates, lengths, ticks |
| Schedule | | activity: a schedule bar, its done part full; milestone: a diamond, full when reached | phase: its bars and its row, with a thin full bar | dependency: orthogonal, with head and hops | activities with dates and float, milestones | durations, dates, ticks |
| Status report | overall health and each dimension | decision needed, outcome, change | | | milestones, risks, sources | dates, amounts |

The cards of the status report are neutral: on that page color belongs to the health.

A level (low, medium, high) and a health (green, amber, red) take three status marks: done, risk, late. The word always stands beside the mark, or the score does in a matrix cell; a trend is an arrow and its word.

On the roadmap `--mark` is the picked or dragged element only; today is the schedule's dashed `--ink` line.

On the schedule `--mark` is the critical path and the picked element: a 2px outline and the word "critical". The baseline is an outline in `--line` under its bar, the status date a dashed line in `--ink`, days off a `--grid` ground.

On the agile board a chip is an item's type, its release or a fixed sprint, `--mark` is today and the release dates on the roadmap, and every item carries its status mark. It has no connectors: dependencies are listed in the picked item's card.

## Making a theme

Copy `plugins/artifacts/shared/themes/default.css`, change values, keep every token. Nothing outside the file changes. `plugins/artifacts/shared/themes/alt.css` is a second complete theme kept for checking exactly that: it differs from the default in every group of tokens (surfaces, ink, emphasis, status, groups, keys, fonts, geometry, treatment).

The treatment tokens change the character of a theme more than the palette does:

| Character | `--fill-mix` | `--stroke-mix` | `--band-mix` |
|---|---|---|---|
| Pale bands on plain bodies (the default) | 0% | 100% | 20% |
| Solid bands (`alt.css`) | 5% | 65% | 100% |
| Tinted fills | 13% | 100% | 27% |
| Outlines only | 0% | 100% | 9% |

`--band-ink` follows `--band-mix`: with solid bands it inverts against the group colors; with pale bands it equals `--ink`.

A project theme may name system font stacks only, or load web fonts from Google Fonts; either way each font token ends in a generic family.

A theme is acceptable when these pairs reach their contrast ratio in light and in dark:

- 4.5:1: `--ink` and `--ink-2` on `--canvas`, on `--surface`, on `--node`, and on a node body and a lane header of every group color; `--band-ink` on a header band of every group color, of `--neutral` and of `--accent`; `--mark` on `--surface`; each key color on its chip ground (the key color mixed at `--chip-mix` into `--node`); each group color, as a zone label, on its zone ground (at `--zone-mix` into `--surface`); `--ink` and `--ink-2` on a zone ground of every group color (the member rows of a package that holds packages); `--ink` and `--ink-2` on a highlighted row (`--mark` at `--highlight-mix` into `--node`); `--node` on `--accent` and `--ink` on `--grid`, the text of a view option's selected and other segments.
- 3:1: `--line` on `--surface`, which is also the toggle's outline and its thumb's; every status token on `--node`; every group color, and its outline mix, on `--surface`; the outline mix of a group color on the zone ground of another group color (a nested package inside its parent) and `--line` on a zone ground of every group color; the accent outline mix (`color-mix` of `--accent` at `--stroke-mix` with `--line`) on `--surface`; `--accent` on `--surface`, the toggle's on track.
