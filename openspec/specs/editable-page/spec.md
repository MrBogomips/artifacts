# editable-page Specification

## Purpose

What an artifact page that a person can edit offers: the edits, Save, and the way the changes come back into the model.

## Requirements

### Requirement: Editing is optional
A type SHALL opt in to editing in its metadata. A page of a type that does not opt in SHALL carry none of the editing code.

#### Scenario: Diagram page
- **WHEN** an ERD page is produced
- **THEN** it contains no editing or saving code

### Requirement: Edits are kept as data
An edit SHALL change the page's model, never only its markup, and the page SHALL say how many edits are not saved or confirmed.

#### Scenario: Item moved
- **WHEN** the viewer moves a story to another sprint
- **THEN** every view follows the changed model and the page counts one edit

### Requirement: Always editable, every change undoable
An editable page SHALL be editable as soon as it opens, with no mode to turn on, and its side panel SHALL list every change with a way to undo it.

#### Scenario: One change undone
- **WHEN** the viewer has made two changes and undoes the first from the list
- **THEN** the model keeps only the second

### Requirement: Save where the host allows it
On a published page that the viewer can edit, Save SHALL publish the document regenerated from the changed model. Elsewhere the page SHALL say that changes are not saved there and SHALL let the viewer copy them as text.

#### Scenario: Local file
- **WHEN** the page is opened as a local file and edited
- **THEN** no Save is shown and the changes can be copied

### Requirement: Edits in the AskStage answer
Inside AskStage the answer SHALL carry the edits beside the decision and the comments. Both decisions SHALL hand over the edits.

#### Scenario: Approved with edits
- **WHEN** the viewer moves a story and approves
- **THEN** the answer holds `decision: "approve"` and the edit

### Requirement: Changes read back
One script SHALL apply the changes of a saved page or of an AskStage answer to the local model, refuse unknown ids and invalid values, and print what changed.

#### Scenario: Unknown id
- **WHEN** an answer changes an item the model does not hold
- **THEN** the script writes nothing and names the id

### Requirement: Elements added and removed
A type SHALL be able to declare, for each kind of element, that a person may add or remove it on the page. Such a change SHALL be listed, undone, saved, copied, handed over in the answer and read back like any other. A type that does not declare it SHALL behave as before.

#### Scenario: Added and read back
- **WHEN** the person adds an element and approves in AskStage
- **THEN** the read-back script appends it to the model with its fields and prints that it was added

#### Scenario: Removed and undone
- **WHEN** the person removes an element and undoes it from the Changes tab
- **THEN** the element is back at its place and no change is listed

#### Scenario: Not declared
- **WHEN** an answer adds or removes an element of a kind that does not allow it, or adds one whose id exists
- **THEN** the page ignores it, and the read-back script writes nothing and names it
