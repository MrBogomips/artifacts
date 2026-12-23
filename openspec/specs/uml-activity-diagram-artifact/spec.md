# uml-activity-diagram-artifact Specification

## Purpose

The UML activity diagram: actions, objects, control nodes and flows across partitions, produced from a data model.

## Requirements

### Requirement: Skill turns a request into an activity diagram page
The `uml` skill SHALL serve a UML activity diagram: from a process description, user stories or a use case scenario, code or a workflow definition, or an existing model file, it writes an activity model file (`<name>.activity.uml.json`) and produces its artifact page.

#### Scenario: From a process with roles
- **WHEN** the user describes an order handled by a customer, a shop and a warehouse, with a check that can refuse the order
- **THEN** the skill writes one partition per role, an action per step, a decision with a guard on each outgoing flow, and produces the page

#### Scenario: Parallel steps
- **WHEN** the user says that two steps happen at the same time and the process goes on when both are done
- **THEN** the skill writes a fork, the two actions and a join

### Requirement: The activity model holds data, not markup
A model SHALL hold a title, an optional description, optional partitions (at most sixteen), nodes, optional flows and optional interruptible regions, and SHALL NOT carry markup, styles, scripts or positions. A node SHALL have a unique id and a kind (`action` by default), and a step SHALL have a name. When the model has partitions, every node SHALL name its partition. Every error SHALL name its element.

#### Scenario: Position field rejected
- **WHEN** a node carries an `x` field
- **THEN** validation fails, naming the node and the field

#### Scenario: Node without a partition
- **WHEN** a model has partitions and a node names none
- **THEN** validation fails, naming the node

#### Scenario: Seventeen partitions rejected
- **WHEN** a model defines seventeen partitions
- **THEN** validation fails and says at most sixteen are allowed

### Requirement: Flows, control nodes, pins and regions
A flow SHALL join two nodes and MAY carry a guard, a weight (a whole number of at least one), pin names and the interrupting flag. Nothing SHALL enter an initial node or leave a final or flow final node; a decision SHALL have one flow in and two or more out, each with a guard. Pins SHALL be on an action, a call or a send only. A region SHALL hold nodes of one partition and regions SHALL NOT overlap.

#### Scenario: Decision without a guard
- **WHEN** a flow out of a decision has no guard
- **THEN** validation fails, naming the flow

#### Scenario: Unknown pin
- **WHEN** a flow names a pin that its node does not list
- **THEN** validation fails, naming the flow, the pin and the node's pins

#### Scenario: Region across partitions
- **WHEN** a region holds nodes of two partitions
- **THEN** validation fails, naming the region and the partitions

### Requirement: Nodes drawn as actions, signals, objects and control marks
An action SHALL be drawn as a rounded node with stereotypes as chips and pins as small squares on its borders, labelled in the data face; a call SHALL carry a rake mark. A send SHALL be a pentagon pointing out, an accept a notched pentagon, a time event an hourglass with its name under it, an object a sharp rectangle with its state in brackets. Control nodes SHALL use the shared control marks.

#### Scenario: Action with pins
- **WHEN** `Place order` has the output pin `order`
- **THEN** a small square sits on its bottom border and the pin name is written inside the node near it

#### Scenario: Coherent with the state machine
- **WHEN** the reviewer puts the initial, final and decision of an activity page beside those of a state machine page, in the same theme and mode
- **THEN** they are drawn with the same shapes, strokes and sizes

### Requirement: Partitions drawn as lanes
Each partition SHALL be drawn as a lane in a group role, one column per partition in the order listed, the lane's header carrying its name; every node SHALL lie inside its lane. An interruptible region SHALL be a dashed boundary around its nodes with its name. An interrupting flow SHALL carry the lightning bolt.

#### Scenario: Three lanes
- **WHEN** the model defines `Customer`, `Shop` and `Warehouse`
- **THEN** three lanes are drawn side by side in three group roles, each holding only its own nodes

#### Scenario: Coherent with the sequence diagram
- **WHEN** the reviewer puts the lane header of an activity page beside a lifeline head of a sequence diagram page, in the same theme and mode
- **THEN** band, outline and name face are drawn the same way

### Requirement: Flow notation
A flow SHALL be a solid connector in the line role with an open arrowhead; its label SHALL be `[guard]` and `{weight = n}` when present. Connectors SHALL meet the outline of a node or a mark, end on a pin when one is named, and hop at crossings.

#### Scenario: Guards and weight
- **WHEN** a flow has the guard `valid` and the weight 2
- **THEN** its label reads `[valid]` and `{weight = 2}`

### Requirement: Activity detail levels
The page SHALL offer three detail levels, switched by the view options or the keys `1`, `2` and `3`: everything shown; pins hidden; names only (pins, guards and weights hidden). Changing the level SHALL redraw and lay the diagram out again.

#### Scenario: No pins
- **WHEN** the viewer chooses no pins
- **THEN** no node shows a pin square or a pin name and the flows end on the nodes

### Requirement: Automatic layout of an activity diagram
The diagram SHALL be laid out automatically, nodes in layers top to bottom with lanes as columns: nodes do not overlap, each node lies inside its lane, and connectors do not cross a node they do not start or end at. When the layout library cannot be loaded, the nodes SHALL be arranged by a fallback that keeps each node in its lane, and a notice SHALL say automatic layout was unavailable.

#### Scenario: Sample laid out
- **WHEN** the sample model is drawn
- **THEN** every node lies inside its lane, no two nodes overlap and no connector passes through an unrelated node

#### Scenario: Layout library unavailable
- **WHEN** the layout library cannot be loaded
- **THEN** the fallback keeps each node in its lane and the notice is shown

### Requirement: Light and dark activity diagram under any theme
An activity diagram page SHALL be complete and legible in light and dark under every complete theme, including a non-default one.

#### Scenario: Alternate theme in dark
- **WHEN** an activity page is produced with the alternate theme and viewed in dark mode
- **THEN** every lane, node, pin, mark, chip, connector and label is visible with the alternate theme's dark values, and text reaches the contrast ratios set by the visual design

### Requirement: Activity highlighting, flows table, legend and counts
Pointing at or pinning a node, a lane or a region SHALL highlight it, its flows and the nodes at their other ends; pointing at or pinning a flow SHALL highlight it, its two ends and its row of the flows table. The page SHALL carry a flows table (from, kind, to, guard, weight), a legend card that explains only the notation the drawing uses, and a counts line with the numbers of nodes by kind, flows and partitions.

#### Scenario: Legend matches the model
- **WHEN** a model has actions, a decision, an initial and a final, and no pin, object, signal or region
- **THEN** the legend shows those samples and none of the others

#### Scenario: Counts line
- **WHEN** the sample model is drawn
- **THEN** the counts line names the numbers of actions and other nodes, flows and partitions
