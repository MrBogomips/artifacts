# uml-deployment-diagram-artifact Specification

## Purpose

Lets the user draw a UML deployment diagram (nodes, devices, execution environments, the artifacts deployed on them and their communication paths) as a self-contained, themable artifact page, coherent with the other UML types. It reuses the component diagram's notation and layout.

## Requirements

### Requirement: The uml skill turns a request into a deployment diagram page
The `uml` skill SHALL serve deployment diagrams: from infrastructure as code (Terraform, Kubernetes manifests, docker-compose), a topology description or a component model it writes `<name>.deployment.uml.json` and produces its page.

#### Scenario: From a Kubernetes manifest
- **WHEN** the user hands over manifests of a cluster with two deployments and a service between them
- **THEN** the cluster becomes an execution environment, each deployment an artifact on a node of its own inside it, the service a communication path, and the page is produced

### Requirement: The deployment model holds data, not markup
A deployment model SHALL be a JSON document with a title, an optional description, nodes and optional artifacts, components, paths, dependencies and specifications. Validation SHALL reject unknown fields, positions and styles, naming the element and the field. Nodes, artifacts, components and specifications SHALL share one namespace of ids, and a model SHALL have at most sixteen nodes that hold nodes or artifacts.

#### Scenario: Position field rejected
- **WHEN** a node carries an `x`, `position` or `style` field
- **THEN** validation fails, naming the node and the field

#### Scenario: Shared id rejected
- **WHEN** a node and an artifact have the same id
- **THEN** validation fails, naming the id

### Requirement: Nodes, artifacts and connectors are checked
A node kind SHALL be `node`, `device` or `environment`; an artifact SHALL name the node it is deployed on and the components it manifests; a communication path SHALL join two nodes and SHALL NOT join a node to itself; a dependency SHALL join defined elements and no specification; a specification SHALL belong to an artifact and list properties with unique names.

#### Scenario: Path to an artifact rejected
- **WHEN** a path ends at an artifact
- **THEN** validation fails, saying a communication path joins nodes

#### Scenario: Duplicate property rejected
- **WHEN** a specification lists the property `replicas` twice
- **THEN** validation fails, naming the specification and the property

### Requirement: Nodes drawn as boxes
A node SHALL be drawn as a three-dimensional box: the front face in the node body role, the top and right faces in the band role, the outline in its group role, its name in the front face and its kind or stereotypes as chips. A node that holds nodes or artifacts SHALL be a larger box in the zone ground of its group with its content inside, nested to any depth; a node outside every such box of a model that has some SHALL be neutral with a dashed outline.

#### Scenario: Device chip
- **WHEN** a node has the kind `device`
- **THEN** its box carries the chip «device»

#### Scenario: Artifact inside its node
- **WHEN** an artifact names the node `web`
- **THEN** it is drawn inside the box of `web` with the page icon

### Requirement: Paths, manifests and dependencies drawn
A communication path SHALL be a solid line with its protocol in guillemets and its label at the middle and its multiplicities at the ends; a manifest SHALL be a dashed line with an open arrowhead from the artifact to its component, labelled «manifest»; a dependency SHALL be a dashed line with an open arrowhead.

#### Scenario: Path label
- **WHEN** a path has the protocol `HTTP`
- **THEN** its label «HTTP» sits at the middle of the line

### Requirement: Specifications drawn
A specification SHALL be a header-band node with the chip «deployment spec» and one `name = value` row per property, joined to its artifact by a dashed line with an open arrowhead at the artifact.

#### Scenario: Specification points at its artifact
- **WHEN** a specification belongs to an artifact
- **THEN** a dashed line with an open arrowhead runs from the specification to the artifact, and the legend shows it

#### Scenario: Specification rows
- **WHEN** a specification lists `replicas` and `memory`
- **THEN** its node shows two rows, the names in the member face and the values in the data face

### Requirement: Layout and fallback
The layout SHALL run left to right and downward and keep the direction whose drawing fits a 1200 by 750 frame at the larger scale, wrapping a long chain of nodes into rows of about the page's proportions, with nodes that hold others as nested zones. Without the layout library the nodes SHALL be arranged in a grid that keeps their nesting, with a notice.

#### Scenario: Labels clear of nodes
- **WHEN** a drawing is laid out with the library
- **THEN** every connector segment is horizontal or vertical and no label overlaps a node or another label

#### Scenario: Library unavailable
- **WHEN** the layout library cannot load
- **THEN** a notice says so and every artifact stays inside its node

### Requirement: View options, table and counts
The page SHALL offer the detail levels All details, Without specifications (when the model has specifications) and Names only, with the keys 1 to 3, and a Dependencies switch on `D` when the model has dependencies. A Relationships table SHALL list From, Kind, To and the multiplicities in words, and the counts line SHALL state nodes, artifacts, components, specifications and connectors with their kinds.

#### Scenario: Names only
- **WHEN** the reader chooses Names only
- **THEN** artifacts, components and specifications are hidden and the nodes keep their paths

### Requirement: Coherence and themes
The deployment diagram SHALL draw its roles as the other UML types do: the node and band roles, the zone ground and group colors, the stereotype chip, the line and the dashed variant, with no token added.

#### Scenario: Coherent with the component diagram
- **WHEN** the reviewer puts an artifact of a deployment page beside an artifact of a component page, in the same theme and mode
- **THEN** the icon, band, outline and chip are drawn the same way

#### Scenario: Light and dark under the alternate theme
- **WHEN** the page is rendered under the `alt` theme in light and in dark
- **THEN** every shape is legible and no hard-coded color shows
