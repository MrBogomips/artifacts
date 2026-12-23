# uml-composite-structure-diagram-artifact Specification

## Purpose

Lets the user draw a UML composite structure diagram (the internal structure of one class or component: its parts, ports, connectors, interfaces and collaborations) as a self-contained, themable artifact page, coherent with the other UML types. It reuses the component diagram's ports, balls, sockets and nesting.

## Requirements

### Requirement: The uml skill turns a request into a composite structure diagram page
The `uml` skill SHALL serve composite structure diagrams: from code, a design description or a component model it writes `<name>.composite.uml.json` and produces its page.

#### Scenario: From a class
- **WHEN** the user asks for the internal structure of a class that owns a handler, a store and a payment client
- **THEN** the class becomes the classifier, each owned object a part, and the page is produced

### Requirement: The composite structure model holds data, not markup
A model SHALL be a JSON document with a title, an optional description, one classifier with a name, interfaces, at least one part, connectors and collaborations. Validation SHALL reject unknown fields, positions and styles, naming the element and the field. Parts and collaborations SHALL share one namespace of ids, ids SHALL NOT contain a dot, the id `self` SHALL be reserved for the classifier, and at most sixteen parts SHALL hold other parts.

#### Scenario: Position field rejected
- **WHEN** a part carries an `x`, `position` or `style` field
- **THEN** validation fails, naming the part and the field

#### Scenario: Reserved id rejected
- **WHEN** a part has the id `self`
- **THEN** validation fails, saying that the id names the classifier

### Requirement: Parts and ports are checked
A part multiplicity SHALL be n, n..m, n..* or *, and a port SHALL carry one interface. A connector end SHALL be a part, a port of a part (`part.port`) or a port of the classifier (`self.port`), and a connector SHALL NOT join a part to itself.

#### Scenario: Port with two interfaces
- **WHEN** a port provides one interface and requires another
- **THEN** validation fails, saying that a port carries one interface

### Requirement: Connectors are checked
A plain connector SHALL join parts and MAY carry multiplicities; an assembly SHALL name an interface that its `from` end requires and its `to` end provides; a delegation SHALL join a port of the classifier, or of a part that holds parts, and a part inside it, from the port inward for a provided interface and from the part outward for a required one. A collaboration SHALL bind each of its roles to a defined part.

#### Scenario: Assembly with the wrong direction
- **WHEN** an assembly's `from` end does not require the interface
- **THEN** validation fails, saying which end requires it

#### Scenario: Required interface delegated inward
- **WHEN** a delegation runs from a port that requires an interface to a part inside
- **THEN** validation fails, saying the delegation runs outward

#### Scenario: Delegation to a part outside
- **WHEN** a delegation joins a part outside the classifier's content
- **THEN** validation fails, saying what a delegation joins

#### Scenario: Binding to a missing part
- **WHEN** a binding names a part that is not defined
- **THEN** validation fails, naming the collaboration and the part

### Requirement: The classifier and its parts drawn
The classifier SHALL be a container in the zone ground of its group, its name and stereotypes in its label row. A part SHALL be a header-band node titled `name : Type` with its multiplicity in a chip, the band alone when it has no terminal; a part that holds parts SHALL be a nested container.

#### Scenario: Part without terminals
- **WHEN** a part has no port, ball or socket
- **THEN** it is drawn as its band alone, with no empty body

### Requirement: Ports and interfaces drawn
A port SHALL be a square on the border of its owner, at the side where its connector arrives; a provided interface SHALL be a ball and a required one a socket, and an assembly one ball in its socket, labelled with the interface. A delegation SHALL be an arrow, from the port inward for a provided interface and from the part outward for a required one.

#### Scenario: Port at the arrival side
- **WHEN** a part has a port that a connector reaches from the right
- **THEN** the port's square is on the right border of the part

#### Scenario: Delegation inside the classifier
- **WHEN** a port of the classifier that provides an interface is delegated to a part
- **THEN** the arrow runs inside the classifier from its port to the port of the part

### Requirement: Collaborations drawn
A collaboration SHALL be a dashed ellipse inside the classifier with its name and type, joined by a dashed line labelled with the role to each part that plays one.

#### Scenario: Two roles
- **WHEN** a collaboration binds the roles `buyer` and `seller`
- **THEN** two dashed lines leave the ellipse, one labelled `buyer`, the other `seller`

### Requirement: Layout and fallback
The layout SHALL run left to right and downward and keep the direction whose drawing fits a 1200 by 750 frame at the larger scale, with the parts that hold parts as nested zones, and the terminals placed on the border of their owner after the layout, so that the ELK layout and the grid fallback share one code path. Without the layout library the parts SHALL be arranged in a grid that keeps their nesting, with a notice.

#### Scenario: Orthogonal connectors and clear labels
- **WHEN** a drawing is laid out with the library
- **THEN** every connector segment is horizontal or vertical and no label overlaps a node, a port or another label

#### Scenario: Library unavailable
- **WHEN** the layout library cannot load
- **THEN** a notice says so and every part stays inside the classifier

### Requirement: View options, table and counts
The page SHALL offer the detail levels All details and Names only, with the keys 1 and 2. A Relationships table SHALL list From, Kind, To and the multiplicities in words, and the counts line SHALL state parts, collaborations and connectors with their kinds.

#### Scenario: Names only
- **WHEN** the reader chooses Names only
- **THEN** collaborations, ports, balls, sockets and delegations are hidden and the connectors between parts stay

### Requirement: Coherence and themes
The composite structure diagram SHALL draw its roles as the component diagram does: the header-band node, the zone ground and group colors, the port, ball and socket, the stereotype chip, the line and the dashed variant, with no token added.

#### Scenario: Coherent with the component diagram
- **WHEN** the reviewer puts a part with a port of a composite page beside a component with a port of a component page, in the same theme and mode
- **THEN** the band, outline, port square and chip are drawn the same way

#### Scenario: Light and dark under the alternate theme
- **WHEN** the page is rendered under the `alt` theme in light and in dark
- **THEN** every shape is legible and no hard-coded color shows
