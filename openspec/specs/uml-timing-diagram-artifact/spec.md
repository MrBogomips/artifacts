# uml-timing-diagram-artifact Specification

## Purpose

The UML timing diagram: lifelines whose states or values change along one time axis, with messages and constraints, produced from a data model.

## Requirements

### Requirement: Skill turns a request into a timing diagram page
The `uml` skill SHALL serve a UML timing diagram: from a protocol or signal specification, timestamped logs, a real-time requirement in prose, or an existing model file, it writes a timing model file (`<name>.timing.uml.json`) and produces its artifact page.

#### Scenario: From logs
- **WHEN** the user hands over timestamped log lines of three components and asks for the timing diagram
- **THEN** the skill writes a model with one lifeline per component, one timeline entry per change at its timestamp, a message for each request that made another component change, and produces the page

#### Scenario: From a requirement with no numbers
- **WHEN** the user describes the order of events with no times
- **THEN** the skill lists the events as `instants`, uses them as the times, and produces a page whose instants are equally spaced

### Requirement: The timing model holds data, not markup
A model SHALL hold a title, an optional description, an optional unit, start and end, optional instants and groups, lifelines, and optional messages and constraints, and SHALL NOT carry markup, styles, scripts or positions. Time SHALL be to scale (every time a finite number) or by order (every time an instant declared in `instants`), never both. Every rule SHALL be checked and every error SHALL name its element.

#### Scenario: Position field rejected
- **WHEN** a lifeline carries an `x` field or a message a `y` field
- **THEN** validation fails, naming the element and the field

#### Scenario: Mixed time rejected
- **WHEN** a model declares instants and a timeline entry carries a number, or has no instants and an entry names an instant
- **THEN** validation fails, saying what the time must be

#### Scenario: Not a time
- **WHEN** a time is a boolean or not a finite number
- **THEN** validation fails, naming the field

### Requirement: Lifelines and their timelines
A lifeline SHALL have a unique name and a kind, `state` or `value`, and MAY carry a type, stereotypes and a group. A state lifeline SHALL list its states and each timeline entry SHALL name one of them; a value lifeline SHALL have no states and each entry a value. The entries of a timeline SHALL run forward in time. At most sixteen groups are allowed.

#### Scenario: Unknown state rejected
- **WHEN** a timeline entry names a state the lifeline does not list
- **THEN** validation fails, naming the lifeline and the state

#### Scenario: Timeline out of order
- **WHEN** an entry is not later than the one before it
- **THEN** validation fails, naming the entry

#### Scenario: Seventeen groups rejected
- **WHEN** a model defines seventeen groups
- **THEN** validation fails, saying that at most sixteen groups are allowed

### Requirement: Messages and constraints
A message SHALL join two different lifelines, have a kind (`sync`, `async` or `reply`), a time of leaving and optionally a time of arrival not before it, and both lifelines SHALL have started by then. A constraint SHALL be a duration (from a time to a later one) or a time (at one), on a lifeline, with a label, and MAY be marked violated.

#### Scenario: Arrival before departure rejected
- **WHEN** a message arrives before it leaves
- **THEN** validation fails, naming the message

#### Scenario: Duration needs an order
- **WHEN** a duration constraint ends before it starts
- **THEN** validation fails, naming the constraint

### Requirement: Lifelines drawn
A state lifeline SHALL be drawn as a step line over one row per state, the state names at the left, each row high enough for its name; a value lifeline as a lane of segments that cross at each change, the value inside its segment, cut with an ellipsis when it does not fit and its full text the segment's title. The head of a lifeline SHALL be the header-band node with its type and stereotype chips, and a group a zone.

#### Scenario: Value too long for its segment
- **WHEN** a value is wider than its segment
- **THEN** it is cut with an ellipsis, the full text is the segment's title, and it does not overflow

### Requirement: Messages and constraints drawn
Messages SHALL be numbered in time order and orthogonal, with the sequence diagram's ends: the filled head for `sync`, the open arrowhead for `async`, the dashed variant with the open arrowhead for `reply`. A duration constraint SHALL be a dimension line with an open arrowhead at each end and extension lines to the lifeline, a time constraint a mark on the lifeline; a violated one SHALL take the mark color and say so in its label.

#### Scenario: Sample drawn
- **WHEN** the sample model is drawn
- **THEN** every notation the model uses is visible, and no two text elements overlap

### Requirement: A long time axis stays readable
The time axis SHALL carry ticks on round values (1, 2 or 5 times a power of ten, or every instant by order) at the least step whose spacing takes the widest tick label and a gap, so tick labels never touch. The scale SHALL give the narrowest segment room for its label within a cap on the drawing's width. Labels of messages and constraints SHALL be packed into rows so that no two overlap, and the drawing SHALL be as wide as its labels need.

#### Scenario: A day in seconds
- **WHEN** the axis spans 86400 seconds with a burst of changes within one second
- **THEN** the ticks are on round values, no two tick labels touch, and the burst's changes are drawn at their times

#### Scenario: Long labels
- **WHEN** a lifeline name, a state name, a value, a message label and a constraint label are each longer than forty characters
- **THEN** nothing is clipped or overlaps another text, and a value that does not fit its segment is cut with an ellipsis

### Requirement: Deterministic layout
The diagram SHALL be laid out by the page with no layout library: the same model always gives the same drawing, lanes in model order with a group's lifelines together, one x origin for every lane. There is no library to lose, so no fallback layout and no notice.

#### Scenario: Same model, same drawing
- **WHEN** a model is drawn twice
- **THEN** the two drawings are identical

### Requirement: Timing detail levels and constraints switch
The page SHALL offer three detail levels, by the view options or the keys `1`, `2` and `3`: all details (every listed state a row); used states only (rows for states that occur); names only (each state lifeline as a lane of segments carrying the state names). A Constraints switch (key `c`) SHALL be offered when the model has constraints. A change SHALL redraw.

#### Scenario: Names only
- **WHEN** the viewer chooses names only
- **THEN** each state lifeline is one lane whose segments carry the state names, and messages and constraints keep their places

### Requirement: Timing highlighting and references
Pointing at or pinning a lifeline SHALL highlight it, its messages and the lifelines at their other ends; a message, a constraint or its row in the table SHALL highlight itself and its lifelines. Every lifeline, state change, message and constraint SHALL register a stable reference made from model names and times.

#### Scenario: Pinned message
- **WHEN** the viewer clicks a message
- **THEN** the message, its label and its row, and the lifelines it joins stay highlighted and the others are dimmed

### Requirement: Timing table, legend and counts
The page SHALL carry a table with one row per message in time order and per constraint (No., From, Kind, To, Label, At, Status), a legend that explains only the notation the drawing uses, and a counts line with groups, lifelines, messages and constraints.

#### Scenario: Legend matches the model
- **WHEN** a model has state lifelines, sync messages and no value lifeline, constraint or group
- **THEN** the legend shows the state lifeline and the sync arrow and nothing else

### Requirement: Coherence with the other UML types
A timing diagram SHALL draw each role as the other UML types do: the header-band node for a lifeline head, the zone for a group, the chip for a stereotype, the connector ends of the sequence diagram, the line, grid and data-face roles for the axis, and the mark role for a violated constraint. No token role SHALL be added.

#### Scenario: Side by side with the sequence diagram
- **WHEN** a timing diagram and a sequence diagram are viewed in the same theme and mode
- **THEN** their lifeline heads, groups or boxes, stereotype chips, message ends and notes of the same role look the same

### Requirement: Light and dark timing diagram under any theme
A timing diagram page SHALL be complete and legible in light and dark under every complete theme, including a non-default one.

#### Scenario: Alternate theme in dark
- **WHEN** a timing diagram page is produced with the alternate theme and viewed in dark mode
- **THEN** every lane, head, zone, line, tick, label and constraint is visible with the alternate theme's dark values, and text reaches the contrast ratios set by the visual design
