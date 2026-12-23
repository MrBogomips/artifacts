# uml-state-machine-diagram-artifact Specification

## Purpose

The UML state machine diagram: the states of one thing, its pseudostates, regions and transitions, produced from a data model.

## Requirements

### Requirement: Skill turns a request into a state machine diagram page
The `uml` skill SHALL serve a UML state machine diagram: from a description of an object's life, a list of statuses with their allowed changes, code with a status enum or a state pattern, or an existing model file, it writes a state machine model file (`<name>.state.uml.json`) and produces its artifact page.

#### Scenario: From a status list
- **WHEN** the user hands over the statuses of an order and the events that move it between them
- **THEN** the skill writes one state per status, one transition per allowed change with its trigger, an initial pseudostate and a final one, and produces the page

#### Scenario: From a description with parallel work
- **WHEN** the user describes payment and picking happening at the same time inside a fulfilment stage
- **THEN** the skill writes a composite state with two regions, each holding its own states, and produces the page

### Requirement: The state machine model holds data, not markup
A model SHALL hold a title, an optional description, states and optional transitions, and SHALL NOT carry markup, styles, scripts or positions. A state SHALL have a unique id and, unless it is a pseudostate, a name; it MAY have a kind (`state` or a pseudostate), a parent, a region, `entry`, `do` and `exit` activities, internal transitions, stereotypes and a submachine name. Every rule SHALL be checked and every error SHALL name its element.

#### Scenario: Position field rejected
- **WHEN** a state carries an `x` field
- **THEN** validation fails, naming the state and the field

#### Scenario: Pseudostate with an activity rejected
- **WHEN** an initial pseudostate carries an `entry` activity
- **THEN** validation fails, naming the state and saying a pseudostate has no activities

#### Scenario: Unknown state in a transition
- **WHEN** a transition names a state the model does not define
- **THEN** validation fails, naming the transition and the missing state

### Requirement: Composite states and regions
A state with children SHALL be a composite state; a composite state that has regions SHALL have every state in it name its region, and each region SHALL have at most one initial and one history pseudostate. A composite state SHALL NOT be a pseudostate or a submachine state, and the parents SHALL NOT form a cycle. An entry point and an exit point SHALL have a parent and no region.

#### Scenario: Region missing
- **WHEN** a composite state has two regions and a state in it names none
- **THEN** validation fails, naming the composite state and the state

#### Scenario: Two initial states in a region
- **WHEN** a region holds two initial pseudostates
- **THEN** validation fails, naming the composite state and both pseudostates

#### Scenario: Parent cycle
- **WHEN** state `a` is the parent of `b` and `b` of `a`
- **THEN** validation fails, naming the states of the cycle

### Requirement: Transitions and pseudostates
A transition SHALL join two states and MAY carry a trigger, a guard and an effect. Nothing SHALL enter an initial pseudostate or leave a final or terminate one; a transition out of an initial, choice, junction, fork or history pseudostate SHALL carry no trigger; a fork SHALL have one incoming and two or more outgoing transitions, a join the reverse; only a simple state SHALL have a transition to itself, and none SHALL join a composite state to a state inside it.

#### Scenario: Leaving a final state
- **WHEN** a transition leaves a final pseudostate
- **THEN** validation fails, naming the transition

#### Scenario: Join with one incoming transition
- **WHEN** a join has one incoming transition
- **THEN** validation fails, naming the join

### Requirement: States drawn as header-band nodes, composite states as zones
A simple state SHALL be drawn as the header-band node, its stereotypes as chips, its activities and internal transitions as data-face rows under the node rule. A composite state SHALL be drawn as a zone in the next group role in order of first appearance, its name as the zone label and its activities as rows; its regions SHALL be separated by a dashed rule, each with its name. A submachine state SHALL show an `include / <name>` row.

#### Scenario: State with activities
- **WHEN** `Placed` has the entry activity `send confirmation` and an internal transition
- **THEN** its node shows the name in the band and the rows `entry / send confirmation` and the internal transition under the rule

#### Scenario: Coherent with the class diagram
- **WHEN** the reviewer puts a state of a state machine page beside a class of a class diagram page, in the same theme and mode
- **THEN** band, outline, corner radius, rule and row faces are drawn the same way

#### Scenario: Two regions
- **WHEN** a composite state has the regions `Picking` and `Payment`
- **THEN** one zone holds both, each region's states lie in its own part, a dashed rule separates the parts and each part shows its region name

### Requirement: Pseudostate and transition notation
Pseudostates SHALL be drawn from the shared marks: initial, final, terminate, choice, junction, fork and join, a history as a circle holding `H` or `H*`, and an entry point and an exit point as circles on the border of their composite state. A transition SHALL be a solid connector in the line role with an open arrowhead and the label `trigger [guard] / effect`; connectors SHALL meet the outline of a mark and hop at crossings.

#### Scenario: Choice with guards
- **WHEN** a choice has two outgoing transitions with the guards `approved` and `declined`
- **THEN** a diamond is drawn with two connectors labelled `[approved]` and `[declined]`

#### Scenario: Entry point on the border
- **WHEN** a composite state has an entry point named `reopen`
- **THEN** a circle is drawn on the border of its zone, labelled `reopen`

### Requirement: State machine detail levels
The page SHALL offer three detail levels, switched by the view options or the keys `1`, `2` and `3`: everything shown; activities and internal transitions hidden; names only (activities, internal transitions, guards and effects hidden). Changing the level SHALL redraw and lay the diagram out again.

#### Scenario: Names only
- **WHEN** the viewer chooses names only
- **THEN** no state shows a row, no transition shows a guard or an effect, and every composite state still holds its states

### Requirement: Automatic layout of a state machine diagram
The diagram SHALL be laid out automatically with the shared layout engine, composite states and regions as compound nodes: elements do not overlap, each state lies inside its composite state and region, and connectors do not cross a state they do not start or end at. When the layout library cannot be loaded, elements SHALL be arranged in a grid that keeps each state in its composite state, and a notice SHALL say automatic layout was unavailable.

#### Scenario: Sample laid out
- **WHEN** the sample model is drawn
- **THEN** every state lies inside its composite state, no two elements overlap and no connector passes through an unrelated state

#### Scenario: Layout library unavailable
- **WHEN** the layout library cannot be loaded
- **THEN** the grid keeps each state in its composite state and the notice is shown

### Requirement: Light and dark state machine diagram under any theme
A state machine diagram page SHALL be complete and legible in light and dark under every complete theme, including a non-default one.

#### Scenario: Alternate theme in dark
- **WHEN** a state machine page is produced with the alternate theme and viewed in dark mode
- **THEN** every state, zone, pseudostate, chip, connector and label is visible with the alternate theme's dark values, and text reaches the contrast ratios set by the visual design

### Requirement: State machine highlighting, transitions table, legend and counts
Pointing at or pinning a state, a composite state, a region or a pseudostate SHALL highlight it, its transitions and the elements at their other ends; pointing at or pinning a transition SHALL highlight it, its two ends and its row of the transitions table. The page SHALL carry a transitions table (from, kind, to, trigger, guard, effect), a legend card that explains only the notation the drawing uses, and a counts line with the numbers of states, composite states and transitions.

#### Scenario: Legend matches the model
- **WHEN** a model has simple states, an initial, a final and transitions, and no composite state, choice or history
- **THEN** the legend shows the state, the initial, the final and the transition samples, and none of the others

#### Scenario: Counts line
- **WHEN** the sample model is drawn
- **THEN** the counts line names the numbers of states, composite states and transitions
