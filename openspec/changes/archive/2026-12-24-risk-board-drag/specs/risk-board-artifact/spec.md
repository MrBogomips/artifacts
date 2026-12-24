## ADDED Requirements

### Requirement: Risks moved on the matrix
The person SHALL be able to move a risk to another cell of its matrix, by pointer, touch and keyboard, which sets its probability and impact as one change that can be undone.

#### Scenario: Reassessed by dragging
- **WHEN** the person drags a threat from probability 3 and impact 4 to the cell of probability 2 and impact 5
- **THEN** the threat has those values, and its score, level and the findings follow

#### Scenario: Dropped elsewhere
- **WHEN** the person presses Esc while dragging, or drops the risk outside its matrix
- **THEN** nothing changes

#### Scenario: By keyboard
- **WHEN** the person presses the up arrow twice on a focused risk and then Undo
- **THEN** its probability went up by two, within the scale, and is then as it was
