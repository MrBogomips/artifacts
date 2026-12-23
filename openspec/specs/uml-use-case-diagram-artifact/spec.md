# uml-use-case-diagram-artifact Specification

## Purpose

Lets the user draw a UML use case diagram (actors, use cases, subjects and the relationships between them) as a self-contained, themable artifact page, coherent with the other UML types of the plugin.

## Requirements

### Requirement: Skill turns a request into a use case diagram page
The plugin's `uml` skill SHALL, from a requirements document, user stories, a list of actors and features, a functional specification, or an existing use case diagram model, write a use case diagram model file named `<name>.usecase.uml.json` and produce its artifact page.

#### Scenario: From user stories
- **WHEN** the user hands over user stories of the form "as a <role> I want <goal>"
- **THEN** each distinct role becomes an actor, each goal a use case associated with that actor, and the page is produced

#### Scenario: From a functional specification
- **WHEN** the user describes two systems, their users and the functions each user performs, with a function that always uses another
- **THEN** the skill writes one subject per system, the actors outside them, the use cases inside, an `include` for the function always used, and produces the page

#### Scenario: Change to an existing diagram
- **WHEN** the user asks to add a use case to a use case diagram the skill produced earlier
- **THEN** the skill edits the existing model file and produces the page again, keeping everything not asked to change

### Requirement: The use case model holds data, not markup
The skill SHALL express a diagram only as a use case diagram model: a JSON document with a title, an optional description, actors, use cases, optional subjects and relationships. Validation SHALL reject unknown fields, positions and styles, naming the element and the field.

#### Scenario: Position field rejected
- **WHEN** a use case carries an `x`, `y`, `position` or `style` field
- **THEN** validation fails, naming the use case and the field

### Requirement: Actors
An actor SHALL have an id unique among actors and use cases and a name, and MAY have stereotypes, an `abstract` flag and a notation, `figure` (the default) or `box`. A model SHALL have at least one actor.

#### Scenario: Duplicate id rejected
- **WHEN** an actor and a use case share the id `order`
- **THEN** validation fails, naming the id

#### Scenario: Unknown notation rejected
- **WHEN** an actor has the notation `icon`
- **THEN** validation fails, listing `figure` and `box`

### Requirement: Use cases and extension points
A use case SHALL have an id and a name, and MAY have a subject, an `abstract` flag, stereotypes and extension points. Extension point names SHALL be unique within their use case. A model SHALL have at least one use case.

#### Scenario: Duplicate extension point rejected
- **WHEN** a use case lists the extension point `payment` twice
- **THEN** validation fails, naming the use case and the extension point

#### Scenario: Unknown subject rejected
- **WHEN** a use case names a subject the model does not define
- **THEN** validation fails, naming the use case and the missing subject

### Requirement: Subjects
A subject SHALL have an id unique among subjects and a name. A model SHALL have at most sixteen subjects. Subjects SHALL NOT nest, and only use cases SHALL belong to a subject.

#### Scenario: Seventeen subjects rejected
- **WHEN** a model defines seventeen subjects
- **THEN** validation fails and suggests merging subjects or splitting the diagram

#### Scenario: Actor in a subject rejected
- **WHEN** an actor carries a `subject` field
- **THEN** validation fails, naming the actor and saying an actor stands outside every subject

### Requirement: Use case relationships
A relationship SHALL have a kind: `association` (an actor and a use case, with optional multiplicities at each end), `include` or `extend` (two use cases), or `generalization` (two actors or two use cases, child to parent). An extend MAY carry a condition and an extension point of the extended use case. No relationship SHALL join an element to itself, and includes and generalizations SHALL NOT form a cycle.

#### Scenario: Association between two use cases rejected
- **WHEN** an association joins the use cases `pay` and `ship`
- **THEN** validation fails, naming the relationship and saying an association joins an actor and a use case

#### Scenario: Unknown extension point rejected
- **WHEN** an extend names the extension point `delivery` that the extended use case does not list
- **THEN** validation fails, naming the relationship and the extension point

#### Scenario: Include cycle rejected
- **WHEN** `a` includes `b` and `b` includes `a`
- **THEN** validation fails, naming the use cases of the cycle

#### Scenario: Invalid multiplicity rejected
- **WHEN** an association end has the multiplicity `many`
- **THEN** validation fails, naming the relationship and the value

### Requirement: Use cases drawn as ellipses
Each use case SHALL be drawn as an ellipse in the node body role, outlined in its subject's group role, its name centred in the node label face and italic when abstract, its stereotypes as chips in the stereotype key role above the name. A use case with extension points SHALL show them inside the ellipse, below a node rule, under the heading `extension points`, one per row in the data face.

#### Scenario: Extension points shown
- **WHEN** `Place order` lists the extension point `payment`
- **THEN** its ellipse shows the name, a rule, the heading `extension points` and the row `payment`, all inside the ellipse

#### Scenario: Use case outside every subject
- **WHEN** a model has subjects and a use case names none
- **THEN** that use case is drawn in the neutral role with a dashed outline

### Requirement: Actors drawn as figures or boxes
An actor with the `figure` notation SHALL be drawn as the sequence diagram's stick figure, its name under it in the node label face. An actor with the `box` notation SHALL be drawn as a header-band node carrying the «actor» chip and its stereotypes. Actors SHALL be drawn outside every subject, in the neutral role with a solid outline.

#### Scenario: System actor as a box
- **WHEN** the actor `Payment service` has the notation `box`
- **THEN** it is drawn as a header-band node with its name in the band and the «actor» chip

#### Scenario: Coherent with the sequence diagram
- **WHEN** the reviewer puts an actor of a use case diagram page beside an actor of a sequence diagram page, in the same theme and mode
- **THEN** the figure has the same proportions, strokes and name face

### Requirement: Subjects drawn as boundaries
Each subject SHALL be drawn as a zone holding its use cases, its name as the zone label, the subjects taking the group roles in order of first appearance and cycling from the sixth. When the model defines no subject, use cases SHALL take the accent role.

#### Scenario: Two subjects
- **WHEN** the model defines `Shop front` and `Back office`
- **THEN** two zones are drawn in two group roles, each holding only its own use cases, and no actor lies inside either

#### Scenario: Coherent with the class diagram
- **WHEN** the reviewer puts a subject of a use case diagram page beside a package zone of a class diagram page, in the same theme and mode
- **THEN** zone ground, outline, corner and label are drawn the same way

### Requirement: Use case relationship notation
An association SHALL be a solid connector in the line role with no end mark and its multiplicities as end labels. An include or extend SHALL be the dashed keyword dependency with an open arrowhead at the included or the extended use case and the keyword `«include»` or `«extend»` as its middle label, an extend's condition following in brackets. A generalization SHALL be a solid connector with a hollow triangle at the parent. Connectors SHALL meet the ellipse outline and hop at crossings.

#### Scenario: Extend with a condition
- **WHEN** `Apply discount` extends `Place order` with the condition `voucher entered`
- **THEN** a dashed connector runs from `Apply discount` to the outline of `Place order` with an open arrowhead there and the label `«extend» [voucher entered]`

#### Scenario: Connector meets the ellipse
- **WHEN** the reviewer inspects any connector end at a use case
- **THEN** the end touches the ellipse's outline, with no gap between the outline and the end mark

### Requirement: Use case detail levels
The page SHALL offer three detail levels, switched by the view options or the keys `1`, `2` and `3`: "All details"; extension points hidden; "Names only" (extension points, multiplicities and extend conditions hidden, keywords kept). Changing the level SHALL redraw and lay the diagram out again.

#### Scenario: Names only
- **WHEN** the viewer chooses names only
- **THEN** no ellipse shows an extension point compartment, no association shows a multiplicity, every extend shows `«extend»` alone, and every subject still holds its use cases

### Requirement: Automatic layout of a use case diagram
The diagram SHALL be laid out automatically with the class diagram's engine, subjects as compound nodes: elements do not overlap, each use case lies inside its subject, no actor lies inside a subject, and connectors do not cross an element they do not start or end at. When the layout library cannot be loaded, elements SHALL be arranged in a grid that keeps each use case in its subject, and a notice SHALL say automatic layout was unavailable.

#### Scenario: Sample laid out
- **WHEN** the sample model is drawn
- **THEN** every use case lies inside its subject, no two elements overlap, every actor is outside both subjects and no connector passes through an unrelated element

#### Scenario: Layout library unavailable
- **WHEN** the layout library cannot be loaded
- **THEN** the grid keeps each use case in its subject and the notice is shown

### Requirement: Light and dark use case diagram under any theme
A use case diagram page SHALL be complete and legible in light and dark under every complete theme, including a non-default one.

#### Scenario: Alternate theme in dark
- **WHEN** a use case diagram page is produced with the alternate theme and viewed in dark mode
- **THEN** every ellipse, figure, box, zone, chip, connector end and label is visible with the alternate theme's dark values, and text reaches the contrast ratios set by the visual design

### Requirement: Use case highlighting
Pointing at or pinning an actor or a use case SHALL highlight it, its connectors and the elements at their other ends; pointing at or pinning a connector SHALL highlight it and its two ends, and the matching rows of the relationships table.

#### Scenario: Pinned actor
- **WHEN** the viewer clicks the actor `Customer`
- **THEN** `Customer`, its associations and generalizations and the elements at their other ends stay highlighted, with their rows in the relationships table

### Requirement: Relationships table, legend and counts
A use case diagram page SHALL carry a relationships table with one row per relationship (from, kind, to, and the multiplicities, condition and extension point in words), a legend card that explains only the notation the drawing uses, and a counts line with the number of subjects, actors and use cases and the relationships counted per kind.

#### Scenario: Legend matches the model
- **WHEN** a model has figure actors, associations and includes, no box actor, no extend, no generalization and no stereotype
- **THEN** the legend shows the actor figure, the use case, the subject, the association and the include samples, and no box actor, extend, generalization or chip sample

#### Scenario: Counts line
- **WHEN** the sample model is drawn
- **THEN** the counts line names the numbers of subjects, actors and use cases and the relationships per kind
