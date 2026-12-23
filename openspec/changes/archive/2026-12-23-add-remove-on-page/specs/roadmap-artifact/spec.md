## ADDED Requirements

### Requirement: Initiatives and milestones added and removed
The person SHALL be able to add and remove initiatives and milestones on the page, by pointer, touch and keyboard, and to undo it.

#### Scenario: New initiative
- **WHEN** the person adds an initiative from the strip or with a double click on a lane
- **THEN** a bar appears on that lane, picked, with its name ready to be typed

#### Scenario: Removed by mistake
- **WHEN** the person presses Delete on a focused bar and then Undo
- **THEN** the bar is back with its dates, lane, status and owner
