# uml-interaction-overview-diagram-artifact Specification

## Purpose

The UML interaction overview diagram: interactions, referenced or drawn in place, connected by control flow, produced from a data model.

## Requirements

### Requirement: Skill turns a request into an interaction overview diagram page
The `uml` skill SHALL serve a UML interaction overview diagram: from a use case or user flow with several scenarios, a set of sequence diagrams, or an existing model file, it writes an interaction overview model file (`<name>.overview.uml.json`) and produces its artifact page.

#### Scenario: From scenarios in order
- **WHEN** the user describes a checkout made of reviewing the cart, paying and then shipping and confirming together
- **THEN** the skill writes one node per scenario, a fork and a join around the two that run together, and produces the page

#### Scenario: From existing sequence diagrams
- **WHEN** the user names three sequence diagrams and the order in which they happen
- **THEN** the skill writes a `ref` node for each, the flows between them, and produces the page

### Requirement: The interaction overview model holds data, not markup
A model SHALL hold a title, an optional description, nodes and optional flows, and SHALL NOT carry markup, styles, scripts or positions. A node SHALL have a unique id and a kind: `ref`, `interaction` or a control kind; a `ref` or an `interaction` SHALL have a name. An interaction SHALL list at most six participants and at most eight messages, each between two different participants. Every error SHALL name its element.

#### Scenario: Position field rejected
- **WHEN** a node carries an `x` field
- **THEN** validation fails, naming the node and the field

#### Scenario: Interaction too large to draw in place
- **WHEN** an interaction lists nine messages
- **THEN** validation fails and suggests giving it its own sequence diagram and referring to it with a `ref` node

#### Scenario: Unknown participant
- **WHEN** a message names a participant the interaction does not list
- **THEN** validation fails, naming the interaction, the message and the participant

### Requirement: Flows and control nodes
A flow SHALL join two nodes and MAY carry a guard. Nothing SHALL enter an initial node or leave a final or flow final node; a decision SHALL have one incoming flow and at least two outgoing flows, each with a guard; a merge at least two incoming and one outgoing; a fork one incoming and at least two outgoing; a join at least two incoming and one outgoing; no flow SHALL join a node to itself.

#### Scenario: Decision without a guard
- **WHEN** a flow out of a decision has no guard
- **THEN** validation fails, naming the flow

#### Scenario: Fork with one outgoing flow
- **WHEN** a fork has one outgoing flow
- **THEN** validation fails, naming the fork

### Requirement: Interactions drawn as frames
An interaction use SHALL be drawn as the frame with a `ref` tag and the name inside; an inline interaction as the frame with an `sd` tag, its participants as header-band heads, a dashed lifeline under each and its messages one per row, numbered, with the sequence diagram's message ends. Control nodes SHALL use the shared control marks, and flows SHALL be solid connectors with an open arrowhead and the label `[guard]`.

#### Scenario: Inline interaction
- **WHEN** an interaction has two participants and a synchronous message and its reply
- **THEN** a frame tagged `sd` is drawn with two heads, two lifelines, a solid message with a filled head and a dashed reply

#### Scenario: Coherent with the sequence diagram
- **WHEN** the reviewer puts an inline interaction of an overview page beside a sequence diagram page, in the same theme and mode
- **THEN** frame, tag, participant head, lifeline and message ends are drawn the same way

#### Scenario: Coherent with the activity diagram
- **WHEN** the reviewer puts the control marks of an overview page beside those of an activity page, in the same theme and mode
- **THEN** they are drawn with the same shapes, strokes and sizes

### Requirement: Interaction overview detail levels
The page SHALL offer three detail levels, switched by the view options or the keys `1`, `2` and `3`: everything shown; interactions collapsed to frames with their names; names only (guards hidden as well). Changing the level SHALL redraw and lay the diagram out again.

#### Scenario: Interactions collapsed
- **WHEN** the viewer chooses collapsed interactions
- **THEN** every inline interaction is drawn as a frame with its `sd` tag and its name, with no head, lifeline or message

### Requirement: Automatic layout of an interaction overview diagram
The diagram SHALL be laid out automatically, nodes in layers top to bottom: nodes do not overlap and connectors do not cross a node they do not start or end at. When the layout library cannot be loaded, the nodes SHALL be arranged in layers by a fallback, and a notice SHALL say automatic layout was unavailable.

#### Scenario: Sample laid out
- **WHEN** the sample model is drawn
- **THEN** no two nodes overlap and no connector passes through an unrelated node

#### Scenario: Layout library unavailable
- **WHEN** the layout library cannot be loaded
- **THEN** the nodes are arranged in layers and the notice is shown

### Requirement: Light and dark interaction overview diagram under any theme
An interaction overview page SHALL be complete and legible in light and dark under every complete theme, including a non-default one.

#### Scenario: Alternate theme in dark
- **WHEN** an interaction overview page is produced with the alternate theme and viewed in dark mode
- **THEN** every frame, head, lifeline, message, mark, connector and label is visible with the alternate theme's dark values, and text reaches the contrast ratios set by the visual design

### Requirement: Interaction overview highlighting, flows table, legend and counts
Pointing at or pinning an interaction or a control node SHALL highlight it, its flows and the nodes at their other ends; pointing at or pinning a flow SHALL highlight it, its two ends and its row of the flows table. The page SHALL carry a flows table (from, kind, to, guard), a legend card that explains only the notation the drawing uses, and a counts line with the numbers of interactions, control nodes and flows.

#### Scenario: Legend matches the model
- **WHEN** a model has `ref` nodes, an initial, a final and flows, and no inline interaction, decision or fork
- **THEN** the legend shows the ref frame, the initial, the final and the flow samples, and none of the others

#### Scenario: Counts line
- **WHEN** the sample model is drawn
- **THEN** the counts line names the numbers of interactions, control nodes and flows
