## MODIFIED Requirements

### Requirement: Skill turns a request into an object diagram page
The plugin's `uml` skill SHALL, from a description of a concrete situation, test data or fixtures, an existing class diagram model with example data, or an existing object diagram model, write an object diagram model file named `<name>.object.uml.json` and produce its artifact page. A request for an object diagram or an instance diagram SHALL be handled as an object diagram and not as a class diagram.

#### Scenario: From a description of a situation
- **WHEN** the user describes a library on one afternoon (members, copies, loans) and asks for its object diagram
- **THEN** the skill writes an object diagram model with those instances, their slots and links, and produces the page

#### Scenario: From a class diagram and example data
- **WHEN** the user hands over a class diagram model and a set of example records
- **THEN** each record becomes an instance of its class, its field values become slots, and its references to other records become links named after the class diagram's association roles

#### Scenario: Object diagram request
- **WHEN** the user asks for an "object diagram" or an "instance diagram"
- **THEN** the `uml` skill produces an object diagram, not a class diagram

#### Scenario: Change to an existing diagram
- **WHEN** the user asks to add an instance to an object diagram the skill produced earlier
- **THEN** the skill edits the existing model file and produces the page again, keeping everything not asked to change

### Requirement: Object detail levels
The page SHALL offer two detail levels, "All details" (all slots) and "Names only", switched by the view options or the keys `1` and `2`. Changing the level SHALL redraw and lay the diagram out again for the new sizes.

#### Scenario: Names only
- **WHEN** the viewer chooses names only
- **THEN** every object shows its band with its chips and no slot rows, and the layout leaves no gap where the rows were

### Requirement: Relationships table, legend and counts
An object diagram page SHALL carry a relationships table with one row per link (From, Kind, To, then the link name and the roles in words) linked to the drawing by highlighting, a legend card that explains the instance title, the slot notation, the link and the navigable end when used, each stereotype used, the enumeration literal when used and each package with its zone sample, and a counts line with the number of packages, objects and links.

#### Scenario: Pinned object highlights its rows
- **WHEN** the viewer clicks `alice`
- **THEN** `alice`, its links and the objects at their other ends stay highlighted, and the rows of those links in the table are highlighted

#### Scenario: Legend matches the model
- **WHEN** a model has no navigable link, no stereotype and no enumeration literal
- **THEN** the legend shows the instance title, the slot notation and the link sample, and no arrowhead, chip or literal sample

## RENAMED Requirements

- FROM: `### Requirement: Links table, legend and counts`
- TO: `### Requirement: Relationships table, legend and counts`
