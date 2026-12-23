## MODIFIED Requirements

### Requirement: Skill turns a request into a class diagram page
The plugin's `uml` skill SHALL, from source code, a textual domain description or requirements document, a DDD domain model, or an existing model file, write a class diagram model file and produce its artifact page.

#### Scenario: From source code
- **WHEN** the user hands over TypeScript classes, interfaces and enums in four folders and asks for their class diagram
- **THEN** the skill writes a model with every class, interface and enumeration, one package per folder, and produces the page

#### Scenario: From a domain description
- **WHEN** the user describes a library domain in prose (books, copies, members, loans) without types
- **THEN** the skill writes a model with those classes, their attributes and relationships, members without a type are allowed, and the page is produced

#### Scenario: From a DDD domain model
- **WHEN** the user describes aggregates, entities and value objects in bounded contexts
- **THEN** each bounded context becomes a package, aggregate roots and value objects carry their stereotypes, and parts an aggregate owns are compositions

#### Scenario: Change to an existing diagram
- **WHEN** the user asks to add a class to a diagram the skill produced earlier
- **THEN** the skill edits the existing model file and produces the page again, keeping everything not asked to change

### Requirement: Detail levels
The page SHALL offer three detail levels: "All details" (all members), public members only, and "Names only". Changing the level SHALL redraw and lay the diagram out again for the new sizes, keeping relationships, packages and stereotypes.

#### Scenario: Public members only
- **WHEN** the viewer chooses public members only
- **THEN** every class shows only its `+` members, classes shrink, and the layout leaves no gap where hidden members were

#### Scenario: Class names only
- **WHEN** the viewer chooses names only
- **THEN** every classifier shows its band with stereotypes and generic box and no compartment, enumeration literals included

#### Scenario: Level by keyboard
- **WHEN** the viewer presses `1`, `2` or `3` with no text field focused
- **THEN** the page switches to all details, public members only or names only

### Requirement: Relationships table
A class diagram page SHALL carry a relationships table with one row per relationship drawn: From, Kind and To, then for associations each end's role and multiplicity in words. Rows SHALL be linked to the drawing by highlighting.

#### Scenario: Row per relationship
- **WHEN** a model has 45 relationships and dependencies are shown
- **THEN** the table has 45 rows, and the composition of `OrderLine` in `Order` reads `Order` composes `OrderLine` as `lines`, zero or more

#### Scenario: Pinned class highlights its rows
- **WHEN** the viewer clicks `Order`
- **THEN** `Order`, its connectors and the classes at their other ends stay highlighted, and the table rows of those connectors are highlighted

### Requirement: Counts line
The page SHALL show in the page's bar the number of packages, classifiers and relationships drawn, with relationships counted per kind.

#### Scenario: Counts follow the view
- **WHEN** a model with 17 dependencies among 45 relationships is drawn and the viewer hides dependencies
- **THEN** the counts line changes from 45 to 28 relationships and drops the dependency count
