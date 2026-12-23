## MODIFIED Requirements

### Requirement: Skill turns a request into a sequence diagram page
The plugin's `uml` skill SHALL, from source code of a call flow, an API or protocol description, logs or traces, a scenario in prose, or an existing model file, write a sequence diagram model file and produce its artifact page.

#### Scenario: From source code
- **WHEN** the user hands over a controller, a service and a repository and asks for the sequence diagram of one request
- **THEN** the skill writes a model with one participant per object, a synchronous message per call with its reply, and produces the page

#### Scenario: From a log or trace
- **WHEN** the user hands over a trace of timestamped calls between services
- **THEN** the skill writes a model whose messages follow the order of the trace, nested calls inside the call that caused them

#### Scenario: From a scenario in prose
- **WHEN** the user describes a flow in numbered steps with variants and repetitions
- **THEN** the variants become `alt` or `opt` fragments with guards, the repetitions `loop` fragments, and the page is produced

#### Scenario: Change to an existing diagram
- **WHEN** the user asks to add a message to a diagram the skill produced earlier
- **THEN** the skill edits the existing model file and produces the page again, keeping everything not asked to change

### Requirement: Head strip
While the drawing frame scrolls past the participant heads of an interaction, the sequence page SHALL keep those heads visible at the top of the drawing frame, at the current zoom and horizontal scroll.

#### Scenario: Scrolling a tall interaction
- **WHEN** the viewer scrolls down an interaction 4000px tall
- **THEN** the participant heads of that interaction stay visible above the messages, aligned with their lifelines

#### Scenario: Next interaction
- **WHEN** the viewer scrolls into the referenced interaction's frame
- **THEN** the strip shows that interaction's heads instead

### Requirement: Messages table
A sequence diagram page SHALL carry a messages table with one row per message drawn. Its first columns are No., From (the sender), Kind and To (the receiver); the row also gives the interaction, the label and the fragments around it with their guards. Rows SHALL be linked to the drawing by highlighting.

#### Scenario: Row per message
- **WHEN** a message inside an `alt` operand with the guard `rifiuto` is drawn
- **THEN** its row names its number, sender, label, receiver and kind, and reads `alt [rifiuto]` as its fragment

#### Scenario: Pinned participant highlights its rows
- **WHEN** the viewer clicks `Documenti`
- **THEN** the rows of `Documenti`'s messages are highlighted

### Requirement: Counts line
The page SHALL show in the page's bar the number of interactions, participants, messages per kind and fragments drawn.

#### Scenario: Counts follow the view
- **WHEN** a model with 35 replies among 95 messages is drawn and the viewer hides replies
- **THEN** the counts line changes from 95 to 60 messages and drops the reply count
