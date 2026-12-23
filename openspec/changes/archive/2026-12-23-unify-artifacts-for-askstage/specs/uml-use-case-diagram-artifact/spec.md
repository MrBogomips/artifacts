## MODIFIED Requirements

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

### Requirement: Use case detail levels
The page SHALL offer three detail levels, switched by the view options or the keys `1`, `2` and `3`: "All details"; extension points hidden; "Names only" (extension points, multiplicities and extend conditions hidden, keywords kept). Changing the level SHALL redraw and lay the diagram out again.

#### Scenario: Names only
- **WHEN** the viewer chooses names only
- **THEN** no ellipse shows an extension point compartment, no association shows a multiplicity, every extend shows `«extend»` alone, and every subject still holds its use cases

### Requirement: Relationships table, legend and counts
A use case diagram page SHALL carry a relationships table with one row per relationship (from, kind, to, and the multiplicities, condition and extension point in words), a legend card that explains only the notation the drawing uses, and a counts line with the number of subjects, actors and use cases and the relationships counted per kind.

#### Scenario: Legend matches the model
- **WHEN** a model has figure actors, associations and includes, no box actor, no extend, no generalization and no stereotype
- **THEN** the legend shows the actor figure, the use case, the subject, the association and the include samples, and no box actor, extend, generalization or chip sample

#### Scenario: Counts line
- **WHEN** the sample model is drawn
- **THEN** the counts line names the numbers of subjects, actors and use cases and the relationships per kind
