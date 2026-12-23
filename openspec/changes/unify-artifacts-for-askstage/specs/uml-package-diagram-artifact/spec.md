## MODIFIED Requirements

### Requirement: Skill turns a request into a package diagram page
The plugin's `uml` skill SHALL, from a source tree (modules, namespaces, folders and their imports), an architecture description with layers, an existing class diagram model, or an existing package diagram model, write a package diagram model file named `<name>.package.uml.json` and produce its artifact page.

#### Scenario: From a source tree
- **WHEN** the user hands over a source tree of four top-level folders with subfolders and the imports between them
- **THEN** each folder becomes a package nested as in the tree, each import between folders becomes an `«import»` dependency, and the page is produced

#### Scenario: From a layered architecture description
- **WHEN** the user describes presentation, application, domain and infrastructure layers and which layer uses which
- **THEN** the skill writes one package per layer and a dependency for each use, and produces the page

#### Scenario: Change to an existing diagram
- **WHEN** the user asks to add a package to a package diagram the skill produced earlier
- **THEN** the skill edits the existing model file and produces the page again, keeping everything not asked to change

### Requirement: Package detail levels
The page SHALL offer two detail levels, "All details" (members shown) and "Names only", switched by the view options or the keys `1` and `2`. Changing the level SHALL redraw and lay the diagram out again, keeping nesting and dependencies.

#### Scenario: Names only
- **WHEN** the viewer chooses names only
- **THEN** no member row is drawn, a package without nested packages shrinks to its tab and a short body, and nested packages stay inside their parents

### Requirement: Relationships table, legend and counts
A package diagram page SHALL carry a relationships table with one row per dependency (From the client, Kind, To the supplier) linked to the drawing by highlighting, a legend card that explains the folder, each dependency kind used, each stereotype used and the member keywords when used, and a counts line with the number of packages, members and dependencies, dependencies counted per kind.

#### Scenario: Pinned package highlights its rows
- **WHEN** the viewer clicks `domain`
- **THEN** `domain`, its dependencies and the packages at their other ends stay highlighted, and the rows of those dependencies are highlighted

#### Scenario: Legend matches the model
- **WHEN** a model uses only `import` dependencies and no stereotype
- **THEN** the legend shows the folder and the import sample, and no access, merge, plain dependency or chip sample

## RENAMED Requirements

- FROM: `### Requirement: Dependencies table, legend and counts`
- TO: `### Requirement: Relationships table, legend and counts`
