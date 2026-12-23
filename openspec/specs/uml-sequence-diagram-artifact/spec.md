# uml-sequence-diagram-artifact Specification

## Purpose

UML sequence diagrams produced from a call flow in code, an API or protocol description, logs or traces, or a scenario in prose: the skill writes a small data model, the plugin validates it and delivers an artifact page drawn with the shared visual design and standard UML interaction notation.

## Requirements

### Requirement: Skill turns a request into a sequence diagram page
The plugin's `uml` skill SHALL, from source code of a call flow, an API or protocol description, logs or traces, a scenario in prose, or an existing model file, write a sequence diagram model file and produce its artifact page.

#### Scenario: From source code
- **WHEN** the user hands over a controller, a service and a repository and asks for the sequence diagram of one request
- **THEN** the skill writes a model with one participant per object, a synchronous message per call with its reply, and produces the page

#### Scenario: From a log or trace
- **WHEN** the user hands over a trace of timestamped calls between services
- **THEN** the skill writes a model whose messages follow the order of the trace, nested calls inside the call that caused them

#### Scenario: From a scenario in prose
- **WHEN** the user describes a flow in numbered steps with variants and repetitions
- **THEN** the variants become `alt` or `opt` fragments with guards, the repetitions `loop` fragments, and the page is produced

#### Scenario: Change to an existing diagram
- **WHEN** the user asks to add a message to a diagram the skill produced earlier
- **THEN** the skill edits the existing model file and produces the page again, keeping everything not asked to change

### Requirement: The model holds data, not markup
The skill SHALL express a diagram only as a sequence diagram model: a JSON document with a title, an optional description, optional boxes, participants and one or more interactions. It SHALL NOT write markup, styles, scripts, coordinates or message numbers.

#### Scenario: Model content
- **WHEN** the skill writes a model for any request
- **THEN** the file contains only the model's fields and no HTML, CSS, SVG, script, position or number values

#### Scenario: Position field rejected
- **WHEN** a participant or a step carries an `x`, `y`, `position`, `style` or `number` field
- **THEN** validation fails, naming the element and the field

### Requirement: Participants
A participant SHALL have a unique name and a kind, `lifeline` or `actor`, and MAY carry a type, stereotypes and a box. A box SHALL have a unique name; at most sixteen boxes are allowed.

#### Scenario: Duplicate participant rejected
- **WHEN** two participants share a name
- **THEN** validation fails, naming the duplicate

#### Scenario: Seventeen boxes rejected
- **WHEN** a model defines seventeen boxes
- **THEN** validation fails, saying that at most sixteen boxes are allowed

#### Scenario: Unknown box rejected
- **WHEN** a participant names a box the model does not define
- **THEN** validation fails, naming the participant and the box

### Requirement: Interactions
A model SHALL hold one or more interactions, each with a unique name and an ordered list of steps. The first interaction is the main one; the others MAY be referenced by `ref` steps.

#### Scenario: Several interactions
- **WHEN** a model holds a main interaction and a delivery interaction it references four times
- **THEN** both are drawn, each in its own `sd` frame, the main one first

#### Scenario: Duplicate interaction rejected
- **WHEN** two interactions share a name
- **THEN** validation fails, naming the duplicate

### Requirement: Messages
A message step SHALL have a kind, `sync`, `async` or `create`, a sender and a receiver that are participants of the model, and a label; a message whose sender is its receiver is a self message. A `sync` message MAY hold the steps its receiver performs and a reply; an `async` message MAY hold steps.

#### Scenario: Unknown participant rejected
- **WHEN** a message names a sender that is not a participant
- **THEN** validation fails, naming the message and the participant

#### Scenario: Nested call
- **WHEN** a synchronous call from `Finanza` to `Documenti` holds a call from `Documenti` to `Notifiche` and a reply
- **THEN** `Documenti` is active from the call to its reply, the nested call starts inside that activation, and the reply returns to `Finanza`

#### Scenario: Self message
- **WHEN** a participant sends a message to itself
- **THEN** it is drawn as a loop on its own activation, with a nested activation when it holds steps

### Requirement: Found and lost messages
A message MAY be found, with no sender, or lost, with no receiver. A found message SHALL start from a filled dot on the left edge of its interaction's frame, like a gate; a lost message SHALL end in a filled dot on the right edge of that frame. The line crosses any lifeline in between, so that the dot never sits beside another participant's lifeline.

#### Scenario: Found message
- **WHEN** an interaction starts with a found message to `Finanza`
- **THEN** the message starts from a filled dot on the left edge of the interaction's frame and ends with its kind's arrowhead on `Finanza`'s lifeline

#### Scenario: Found message to a participant with lifelines on its left
- **WHEN** a found message goes to `Finanza` and the actors `Operatore` and `Firmatario` stand left of it
- **THEN** its dot sits on the frame's left edge and its line crosses their lifelines, so it cannot be read as a message from `Firmatario`

#### Scenario: Message with neither end rejected
- **WHEN** a message has no sender and no receiver
- **THEN** validation fails, naming the message

### Requirement: Creation and destruction
A `create` message SHALL target a participant that appears in no earlier step of its interaction; that participant's head is drawn at the create message's row. A `destroy` step SHALL end a participant's lifeline with an X; no later step of the interaction MAY name it.

#### Scenario: Created participant
- **WHEN** `Documenti` creates `RichiestaFirma`
- **THEN** the create message is dashed with an open arrowhead, ends on `RichiestaFirma`'s head, and its lifeline starts there

#### Scenario: Message after destroy rejected
- **WHEN** a step names a participant after its destroy step
- **THEN** validation fails, naming the step and the participant

### Requirement: Combined fragments
A fragment step SHALL have an operator among `alt`, `opt`, `loop`, `par`, `break` and `critical`, and one or more operands, each with an optional guard and a list of steps. `opt`, `loop`, `break` and `critical` SHALL have exactly one operand.

#### Scenario: Fragments drawn
- **WHEN** an `alt` with two operands holds a `loop`
- **THEN** each fragment is a frame over the lifelines its steps involve, its operator in a pentagon tag, the operands split by a dashed separator, each guard in brackets, and the inner frame inset in the outer one

#### Scenario: Unknown operator rejected
- **WHEN** a fragment has the operator `neg`
- **THEN** validation fails, naming the fragment and listing the allowed operators

#### Scenario: Second operand of an opt rejected
- **WHEN** an `opt` fragment has two operands
- **THEN** validation fails, naming the fragment

### Requirement: Interaction uses and gates
A `ref` step SHALL name an interaction of the model or an external interaction, and the participants it covers. A message MAY enter or leave a `ref` or an `sd` frame through a named gate; a gate of a `ref` SHALL match a gate of the interaction it names.

#### Scenario: Reference drawn
- **WHEN** a `ref` to `Consegna avviso` covers `Outbox`, `Notifiche` and `Piattaforma`, and a message enters it through the gate `avviso`
- **THEN** a frame tagged `ref` covers those lifelines with the name centered, and the message ends at the frame's edge with the gate's name beside it

#### Scenario: Unknown gate rejected
- **WHEN** a `ref` uses a gate the referenced interaction does not declare
- **THEN** validation fails, naming the `ref` and the gate

### Requirement: Notes and state invariants
A note step SHALL be placed to the left of, to the right of, or over one or more participants, and MAY carry a stereotype. A state invariant step SHALL be placed on one participant's lifeline.

#### Scenario: Note with a stereotype
- **WHEN** a note over `Finanza` and `Comunicazioni` carries the stereotype `regola`
- **THEN** it is drawn as a note with a folded corner spanning both lifelines, with a «regola» chip in the stereotype key role

#### Scenario: State invariant
- **WHEN** a state invariant `Pronta per l'invio` is placed on `Comunicazioni`
- **THEN** a rounded box with that text sits on `Comunicazioni`'s lifeline at its row

### Requirement: Participant heads and boxes
Each participant SHALL be drawn as the design's header-band node: the name in the band, stereotype chips, the type in one data-face row. An actor SHALL be a stick figure with its name below. Each box SHALL be a zone in its group color around its participants' columns.

#### Scenario: Boxes as zones
- **WHEN** a model defines six boxes
- **THEN** each box is a labelled zone in its group role, the sixth taking the first group role again, and its participants' heads, outlines and activation bars take its group color

#### Scenario: Participant outside every box
- **WHEN** a model has boxes and a participant belongs to none
- **THEN** that participant is drawn in the neutral role with a dashed outline

#### Scenario: Coherent with the class diagram
- **WHEN** the reviewer puts a participant head of a sequence page beside a class of a class diagram page, both in the same theme and mode
- **THEN** band height, insets, outline, band tint, chips and data face are the same, and only the content differs

### Requirement: Message notation
Messages SHALL be horizontal connectors in the line role, numbered in order: a synchronous message with the filled head, an asynchronous one with the open arrowhead, a reply dashed with the open arrowhead. Lifelines SHALL be dashed vertical lines; a message crossing a lifeline SHALL NOT hop.

#### Scenario: Every kind drawn
- **WHEN** an interaction uses every message kind
- **THEN** each message shows its kind's line and end, its number and its label above the line, and the legend lists each kind used

#### Scenario: Numbering
- **WHEN** an interaction has 95 messages including replies
- **THEN** they are numbered 1 to 95 in drawing order, and a referenced interaction is numbered on its own from 1

### Requirement: Deterministic layout
The diagram SHALL be laid out in participant columns and step rows, the same model always giving the same drawing, so that no label overlaps another label, a head or a frame tag, and every text is at least the design's minimum size at drawn size. The model SHALL NOT carry positions.

#### Scenario: Long labels
- **WHEN** a message between adjacent participants has a label wider than their heads
- **THEN** the gap between their lifelines widens to fit it, or the label wraps at the maximum label width and its row grows

#### Scenario: Same model, same drawing
- **WHEN** a model is drawn twice
- **THEN** both drawings are identical

### Requirement: Head strip
While the drawing frame scrolls past the participant heads of an interaction, the sequence page SHALL keep those heads visible at the top of the drawing frame, at the current zoom and horizontal scroll.

#### Scenario: Scrolling a tall interaction
- **WHEN** the viewer scrolls down an interaction 4000px tall
- **THEN** the participant heads of that interaction stay visible above the messages, aligned with their lifelines

#### Scenario: Next interaction
- **WHEN** the viewer scrolls into the referenced interaction's frame
- **THEN** the strip shows that interaction's heads instead

### Requirement: Highlighting in a sequence diagram
A click on a participant SHALL pin it, its lifeline, its messages and the participants at their other ends; a click on a message SHALL pin it and its two participants; a click on a `ref` SHALL pin it and the frame of the interaction it names, scrolled into view. Messages SHALL be reachable by keyboard.

#### Scenario: Participant pinned
- **WHEN** the viewer clicks `Notifiche`
- **THEN** `Notifiche`, its messages and the participants that send to or receive from it stay highlighted and everything else dims

#### Scenario: Reference followed
- **WHEN** the viewer clicks a `ref` to `Consegna avviso`
- **THEN** the `ref` and the `Consegna avviso` frame are highlighted and the frame scrolls into view

#### Scenario: Message by keyboard
- **WHEN** the viewer moves the focus onto a message with Tab and presses Enter
- **THEN** the message and its two participants are pinned and the message shows the focus ring

### Requirement: View switches
The page SHALL offer two switches that redraw the diagram: replies (key `R`), which hides reply messages and keeps activations, and notes (key `N`), which hides notes and state invariants.

#### Scenario: Replies hidden
- **WHEN** the viewer turns replies off
- **THEN** reply messages disappear, rows close up, activation bars keep their extent, the messages table and the counts line drop the replies, and numbering is kept

### Requirement: Light and dark under any theme
A sequence diagram page SHALL be complete and legible in light and dark under every complete theme, including a non-default one.

#### Scenario: Alternate theme in dark
- **WHEN** a sequence diagram page is produced with the alternate theme and viewed in dark mode
- **THEN** every head, lifeline, activation bar, message end, frame, tag, guard, note, state box and zone is visible with the alternate theme's dark values, and text reaches the contrast ratios set by the visual design

### Requirement: Messages table
A sequence diagram page SHALL carry a messages table with one row per message drawn. Its first columns are No., From (the sender), Kind and To (the receiver); the row also gives the interaction, the label and the fragments around it with their guards. Rows SHALL be linked to the drawing by highlighting.

#### Scenario: Row per message
- **WHEN** a message inside an `alt` operand with the guard `rifiuto` is drawn
- **THEN** its row names its number, sender, label, receiver and kind, and reads `alt [rifiuto]` as its fragment

#### Scenario: Pinned participant highlights its rows
- **WHEN** the viewer clicks `Documenti`
- **THEN** the rows of `Documenti`'s messages are highlighted

### Requirement: Legend of the sequence diagram
A sequence diagram page SHALL carry a legend card that explains each message kind used, the actor, activation bar, create and destroy, found and lost, each fragment operator used, `ref` and gates when used, notes, state invariants, each stereotype used, and each box with its zone sample.

#### Scenario: Legend matches the model
- **WHEN** a model uses only synchronous messages with replies, one `alt` and no box
- **THEN** the legend shows those two message samples, the activation bar and the `alt` frame, and nothing else of the notation

### Requirement: Counts line
The page SHALL show in the page's bar the number of interactions, participants, messages per kind and fragments drawn.

#### Scenario: Counts follow the view
- **WHEN** a model with 35 replies among 95 messages is drawn and the viewer hides replies
- **THEN** the counts line changes from 95 to 60 messages and drops the reply count
