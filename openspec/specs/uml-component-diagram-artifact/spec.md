# uml-component-diagram-artifact Specification

## Purpose

Lets the user draw a UML component diagram (components, ports, provided and required interfaces, assemblies, delegations and the artifacts that manifest a component) as a self-contained, themable artifact page, coherent with the other UML types.

## Requirements

### Requirement: The uml skill turns a request into a component diagram page
The `uml` skill SHALL serve component diagrams: from a service or module architecture, source code with its public interfaces or a package diagram model it writes `<name>.component.uml.json` and produces its page.

#### Scenario: From a service architecture
- **WHEN** the user describes services that call each other through named capabilities
- **THEN** each service becomes a component, each capability an interface provided by one component and required by another, each call an assembly, and the page is produced

### Requirement: The component model holds data, not markup
A component model SHALL be a JSON document with a title, an optional description, components, optional interfaces and connectors. Validation SHALL reject unknown fields, positions and styles, naming the component and the field. A component id and a port id SHALL NOT contain a dot, and a model SHALL have at most sixteen containers.

#### Scenario: Position field rejected
- **WHEN** a component carries an `x`, `position` or `style` field
- **THEN** validation fails, naming the component and the field

#### Scenario: Seventeen containers rejected
- **WHEN** seventeen components each hold another component
- **THEN** validation fails and suggests merging containers or splitting the diagram

### Requirement: Interfaces, ports and connectors are checked
Provided and required interfaces SHALL name defined interfaces, a port SHALL carry at most one interface, an assembly SHALL join a requirer and a provider of the interface it names, a delegation SHALL join a port of a container and a part inside it, from the port inward for a provided interface and from the part outward for a required one, and a dependency or realization SHALL join components, not ports. No connector SHALL join a component to itself.

#### Scenario: Assembly with no provider
- **WHEN** an assembly names an interface that its `to` end does not provide
- **THEN** validation fails, naming the connector and the interface

#### Scenario: Delegation to an outsider
- **WHEN** a delegation joins a port to a component that is not inside its container
- **THEN** validation fails, naming the connector

### Requirement: Components, containers and ports drawn
A component SHALL be a header-band node with the component icon at the right of its band and its stereotypes as chips; one that holds components SHALL be a container, drawn in the zone ground of its group with its children inside and nested to any depth; a component outside every container of a model that has containers SHALL be neutral with a dashed outline. A port SHALL be a square on the border of its component or container, on the side where its connector arrives, its name beside it.

#### Scenario: Port at the arrival side
- **WHEN** an assembly reaches the port `checkout` of a container from the left
- **THEN** the square sits on the container's left border and the connector ends on it

#### Scenario: Artifact
- **WHEN** a component lists the artifact `order-service.jar`
- **THEN** an artifact with the page icon is drawn, joined to the component by a dashed arrow labelled «manifest»

### Requirement: Interface and connector notation
A provided interface SHALL be a ball on a short line and a required one a socket; an assembly SHALL be one ball in its socket at the middle of its line with the interface name beside it; a delegation SHALL be a solid line with an open arrowhead; a dependency a dashed line with an open arrowhead; a realization a dashed line with a hollow triangle. An interface that no assembly joins SHALL be drawn on the border of its component or port.

#### Scenario: Ball in socket
- **WHEN** `web` requires `Orders` and `shop.checkout` provides it, joined by an assembly
- **THEN** one ball sits inside one socket at the middle of the line, and neither component draws its own symbol for `Orders`

### Requirement: Layout and fallback
The layout SHALL run left to right and downward and keep the direction whose drawing fits a 1200 by 750 frame at the larger scale, with containers as nested zones, and place each port after the layout, the terminals of a side spread so that none touches another. Without the layout library the components SHALL be arranged in a grid that keeps their nesting, with a notice.

#### Scenario: Orthogonal connectors and clear labels
- **WHEN** a drawing is laid out with the library
- **THEN** every connector segment is horizontal or vertical and no label overlaps a node, a port or another label

#### Scenario: Library unavailable
- **WHEN** the layout library cannot load
- **THEN** a notice says so, containers still hold their children and every port is on a border

### Requirement: View options, table and counts
The page SHALL offer the detail levels All details, Without artifacts (when the model lists artifacts) and Names only, with the keys 1 to 3, and a Dependencies switch on `D` when the model has dependencies or realizations. A Relationships table SHALL list From, Kind and To for every connector, and the counts line SHALL state containers, components, artifacts and connectors with their kinds.

#### Scenario: Names only
- **WHEN** the reader chooses Names only
- **THEN** ports, interface symbols, artifacts and delegations are hidden and an assembly is a plain line labelled with its interface

### Requirement: Coherence and themes
The component diagram SHALL draw its roles as the other UML types do: the header-band node, the zone ground and group colors, the stereotype chip, the line and the dashed variant, with no token added.

#### Scenario: Coherent with the class diagram
- **WHEN** the reviewer puts a component beside a class of a class diagram page, in the same theme and mode
- **THEN** band, outline, chip and corner are drawn the same way

#### Scenario: Light and dark under the alternate theme
- **WHEN** the page is rendered under the `alt` theme in light and in dark
- **THEN** every shape is legible and no hard-coded color shows
