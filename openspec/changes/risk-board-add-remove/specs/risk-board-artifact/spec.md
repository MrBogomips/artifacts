## ADDED Requirements

### Requirement: Risks added and removed on the page
The person SHALL be able to add a threat or an opportunity, write its title and statement, and remove a risk, by pointer and keyboard, and to undo each.

#### Scenario: New threat on a cell
- **WHEN** the person double clicks the cell of probability 4 and impact 5 in the threats matrix
- **THEN** an open threat with those values appears there, picked, with its title ready to be typed

#### Scenario: Not hidden by a filter
- **WHEN** the person adds a risk while filters are set
- **THEN** the new risk is visible

#### Scenario: Removed by mistake
- **WHEN** the person removes a risk and presses the Undo beside the message
- **THEN** the risk is back with all its fields, those not editable on the page included

#### Scenario: Read back
- **WHEN** the person adds a risk, removes another and approves in AskStage
- **THEN** the read-back script writes both into the model and names them
