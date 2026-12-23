# uml-communication-diagram-artifact Specification

## Purpose

Lets the user draw a UML communication diagram (lifelines, the links between them and the numbered messages they exchange) as a self-contained, themable artifact page, from a description or from an existing sequence diagram model, coherent with the other UML types of the plugin.

## Requirements

### Requirement: Skill turns a request into a communication diagram page
The plugin's `uml` skill SHALL, from a description of an interaction, a use case or scenario text, source code, an existing sequence diagram model or an existing communication diagram model, write a communication diagram model file named `<name>.communication.uml.json` and produce its artifact page.

#### Scenario: From a description
- **WHEN** the user describes who calls whom, in which order, during a checkout
- **THEN** each participant becomes a lifeline, each call a message in order with the calls it makes nested under it, and the page is produced

#### Scenario: Change to an existing diagram
- **WHEN** the user asks to add a message to a communication diagram the skill produced earlier
- **THEN** the skill edits the existing model file and produces the page again, keeping everything not asked to change

### Requirement: Conversion from a sequence diagram model
The plugin SHALL convert a valid sequence diagram model into a communication diagram model: participants become lifelines, boxes stay boxes, one interaction's messages keep their order and nesting, a loop operand becomes an iteration, an `opt`, `alt`, `break` or `critical` operand a guard, a `par` operand concurrent branches. Elements with no counterpart SHALL be dropped and each reported.

#### Scenario: Sequence model drawn as a communication diagram
- **WHEN** the user asks to draw `orders.sequence.uml.json` as a communication diagram
- **THEN** the skill converts it to `orders.communication.uml.json`, which passes validation, and produces the page with the same messages in the same order and nesting

#### Scenario: Dropped elements reported
- **WHEN** the converted interaction holds a note and a lost message
- **THEN** the conversion succeeds without them and names each dropped element with its place in the sequence model

#### Scenario: Invalid sequence model refused
- **WHEN** the sequence model fails its own validation
- **THEN** the conversion writes nothing and prints the sequence model's validation errors

### Requirement: The communication model holds data, not markup
The skill SHALL express a diagram only as a communication diagram model: a JSON document with a title, an optional description, optional boxes, lifelines, optional links and messages. Validation SHALL reject unknown fields, positions, styles and message numbers, naming the element and the field.

#### Scenario: Message number rejected
- **WHEN** a message carries a `number` field
- **THEN** validation fails, naming the message and saying numbers are derived from order and nesting

### Requirement: Lifelines and boxes
A lifeline SHALL have a unique name and MAY have a kind (`lifeline`, the default, or `actor`), a type, a box and stereotypes. A model SHALL have at least two lifelines and at most sixteen boxes, and a lifeline SHALL name only a box the model defines.

#### Scenario: Unknown box rejected
- **WHEN** a lifeline names the box `edge` that the model does not define
- **THEN** validation fails, naming the lifeline and the missing box

### Requirement: Links declared or implied
A link SHALL join two lifelines, or one lifeline to itself. A pair of lifelines that exchange a message SHALL be joined by one link whether or not the model declares it; a declared link MAY carry no message. A pair SHALL NOT be declared twice.

#### Scenario: Implied link
- **WHEN** `orders` sends a message to `stock` and no link between them is declared
- **THEN** one link joins `orders` and `stock` and the message is drawn along it

#### Scenario: Duplicate link rejected
- **WHEN** links `orders`–`stock` and `stock`–`orders` are both declared
- **THEN** validation fails, naming the pair

### Requirement: Messages, kinds and nesting
A message SHALL have a label, a kind (`sync` or `async`), a sender and a receiver among the lifelines, and MAY hold the messages its receiver sends while handling it. A `sync` message MAY carry a reply, a label or `true`; an `async` message SHALL NOT. A model SHALL have at least one message.

#### Scenario: Reply on an async message rejected
- **WHEN** an `async` message carries `reply`
- **THEN** validation fails, naming the message and saying only a `sync` message has a reply

#### Scenario: Unknown lifeline rejected
- **WHEN** a message is sent to `ledger`, which is not a lifeline of the model
- **THEN** validation fails, naming the message and the missing lifeline

### Requirement: Guards, iterations and concurrency
A message SHALL carry at most one of a guard and an iteration. A concurrent step SHALL hold two to twenty-six branches, each exactly one message, which may nest.

#### Scenario: Guard and iteration together rejected
- **WHEN** a message carries both `guard` and `iteration`
- **THEN** validation fails, naming the message

#### Scenario: Single branch rejected
- **WHEN** a concurrent step holds one branch
- **THEN** validation fails, saying a concurrent step needs at least two branches

### Requirement: Sequence numbers derived from order and nesting
The page SHALL number every message: top-level messages `1`, `2`, `3` in model order; a message nested under message `n` as `n.1`, `n.2`; the branches of a concurrent step at position `k` as `ka`, `kb`, their nested messages `ka.1`; a reply takes the number of its call.

#### Scenario: Nested and concurrent numbers
- **WHEN** the first message holds a message and then a concurrent step of two branches
- **THEN** they are numbered `1`, `1.1`, `1.2a` and `1.2b`

### Requirement: Lifelines drawn as instances or actors
A lifeline SHALL be drawn as the object diagram's instance node: a header-band node titled `name : Type`, or the name alone without a type, underlined, with its stereotypes as chips and no rows. An actor lifeline SHALL be drawn as the use case diagram's actor node, the stick figure with its name under it.

#### Scenario: Coherent with the object diagram
- **WHEN** the reviewer puts a lifeline of a communication diagram page beside an instance of an object diagram page, in the same theme and mode
- **THEN** band, title face, underline, outline and chips are drawn the same way

### Requirement: Messages drawn along their links
Each link SHALL be a solid connector in the line role, with hops at crossings and a loop for a self link. Its messages SHALL be drawn beside its middle as short arrows parallel to it, one arrow per direction and kind, pointing from sender to receiver: the filled head for `sync`, the open arrowhead for `async`, the dashed line with the open arrowhead for a reply. Beside each arrow SHALL stand its messages' labels, one per line in number order.

#### Scenario: Two messages on one link
- **WHEN** `orders` sends `1.1: total()` and `1.3: clear()` to `cart`, both `sync`
- **THEN** one filled-head arrow pointing to `cart` lies beside the link's middle with the two labels stacked next to it, `1.1` above `1.3`

#### Scenario: Coherent with the sequence diagram
- **WHEN** the reviewer puts the arrows of a communication diagram page beside the messages of a sequence diagram page, in the same theme and mode
- **THEN** each kind has the same head, line and dash, and the numbers the same face

### Requirement: Message labels
A message label SHALL read the sequence number in the data face, then the guard in brackets or the iteration as `*` followed by its text in brackets, also in the data face, then a colon and the message. A reply's label SHALL read the number of its call, then a colon and the reply's label when it has one.

#### Scenario: Iteration label
- **WHEN** message `1.2` carries the iteration `each line` and the label `reserve(item)`
- **THEN** its label reads `1.2 *[each line]: reserve(item)`

### Requirement: Boxes drawn as zones
Each box SHALL be drawn as a zone holding its lifelines, its label as the zone label, the boxes taking the group roles in order of first appearance and cycling from the sixth. A lifeline outside every box of a model that has boxes SHALL be drawn neutral with a dashed outline; with no box defined, lifelines SHALL take the accent role.

#### Scenario: Lifeline outside the boxes
- **WHEN** the model has boxes and `payments` names none
- **THEN** `payments` lies outside every zone, neutral with a dashed outline

### Requirement: Communication detail levels
The page SHALL offer three detail levels, switched by the view options or the keys `1`, `2` and `3`: "All details" (all messages with their labels); message numbers only (arrows with their numbers, no guard, iteration or message text); "Names only" (links drawn, no arrows and no labels). A Replies switch (key `R`) SHALL be offered when the model has replies. Changing the level SHALL redraw and lay the diagram out again.

#### Scenario: Numbers only
- **WHEN** the viewer chooses message numbers only
- **THEN** every arrow is still drawn, each label shows only its number, and the messages table still lists every message in full

### Requirement: Automatic layout of a communication diagram
The diagram SHALL be laid out automatically with the object diagram's engine, boxes as compound nodes, room reserved beside each link for its arrows and labels: lifelines do not overlap, each lies inside its box, no label overlaps another label or a node, and links do not cross a lifeline they do not join. When the layout library cannot be loaded, lifelines SHALL be arranged in a grid that keeps each in its box, and a notice SHALL say automatic layout was unavailable.

#### Scenario: Sample laid out
- **WHEN** the sample model is drawn
- **THEN** every lifeline lies inside its box, no two lifelines overlap, every message label is readable beside its arrow and no label overlaps another

#### Scenario: Layout library unavailable
- **WHEN** the layout library cannot be loaded
- **THEN** the grid keeps each lifeline in its box, every message is still drawn along its link, and the notice is shown

### Requirement: Light and dark communication diagram under any theme
A communication diagram page SHALL be complete and legible in light and dark under every complete theme, including a non-default one.

#### Scenario: Alternate theme in dark
- **WHEN** a communication diagram page is produced with the alternate theme and viewed in dark mode
- **THEN** every lifeline, actor, zone, chip, link, arrow and label is visible with the alternate theme's dark values, and text reaches the contrast ratios set by the visual design

### Requirement: Communication highlighting
Pointing at or pinning a lifeline SHALL highlight it, its links, their messages and the lifelines at their other ends. Pointing at or pinning a message, its label or its row in the messages table SHALL highlight its call path: the message, the messages it is nested in and the messages nested in it, their arrows, links and lifelines, and its row.

#### Scenario: Pinned message path
- **WHEN** the viewer clicks the label `1.1.2`
- **THEN** messages `1`, `1.1`, `1.1.2` and those nested under `1.1.2` stay highlighted with their arrows, links and lifelines, and the others are dimmed

### Requirement: Messages table, legend and counts
A communication diagram page SHALL carry a messages table with one row per message in number order (No., From, Kind and To, then the message, its guard or iteration and its reply), a legend card that explains only the notation the drawing uses, and a counts line with the number of boxes, lifelines and links and the messages counted per kind.

#### Scenario: Legend matches the model
- **WHEN** a model has instance lifelines, sync messages and no actor, async message, reply, guard, iteration, box or stereotype
- **THEN** the legend shows the lifeline, the link and the sync arrow with a numbered label, and no actor, async, reply, guard, iteration, zone or chip sample

#### Scenario: Table in number order
- **WHEN** the sample model is drawn
- **THEN** the messages table lists every message once, ordered `1`, `1.1`, `1.1.1`, …, `1.2a`, `1.2b`, `2`
