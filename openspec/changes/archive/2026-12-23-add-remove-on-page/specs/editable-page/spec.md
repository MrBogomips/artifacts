## ADDED Requirements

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
