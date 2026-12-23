## MODIFIED Requirements

### Requirement: Skill turns a request into a communication diagram page
The plugin's `uml` skill SHALL, from a description of an interaction, a use case or scenario text, source code, an existing sequence diagram model or an existing communication diagram model, write a communication diagram model file named `<name>.communication.uml.json` and produce its artifact page.

#### Scenario: From a description
- **WHEN** the user describes who calls whom, in which order, during a checkout
- **THEN** each participant becomes a lifeline, each call a message in order with the calls it makes nested under it, and the page is produced

#### Scenario: Change to an existing diagram
- **WHEN** the user asks to add a message to a communication diagram the skill produced earlier
- **THEN** the skill edits the existing model file and produces the page again, keeping everything not asked to change

### Requirement: Communication detail levels
The page SHALL offer three detail levels, switched by the view options or the keys `1`, `2` and `3`: "All details" (all messages with their labels); message numbers only (arrows with their numbers, no guard, iteration or message text); "Names only" (links drawn, no arrows and no labels). A Replies switch (key `R`) SHALL be offered when the model has replies. Changing the level SHALL redraw and lay the diagram out again.

#### Scenario: Numbers only
- **WHEN** the viewer chooses message numbers only
- **THEN** every arrow is still drawn, each label shows only its number, and the messages table still lists every message in full

### Requirement: Messages table, legend and counts
A communication diagram page SHALL carry a messages table with one row per message in number order (No., From, Kind and To, then the message, its guard or iteration and its reply), a legend card that explains only the notation the drawing uses, and a counts line with the number of boxes, lifelines and links and the messages counted per kind.

#### Scenario: Legend matches the model
- **WHEN** a model has instance lifelines, sync messages and no actor, async message, reply, guard, iteration, box or stereotype
- **THEN** the legend shows the lifeline, the link and the sync arrow with a numbered label, and no actor, async, reply, guard, iteration, zone or chip sample

#### Scenario: Table in number order
- **WHEN** the sample model is drawn
- **THEN** the messages table lists every message once, ordered `1`, `1.1`, `1.1.1`, …, `1.2a`, `1.2b`, `2`
