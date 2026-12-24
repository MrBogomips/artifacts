# risk-board-artifact Specification

## Purpose

The risk board: a project's threats and opportunities on a probability and impact matrix, in a register and by review date, produced from a data model and edited on the page.

## Requirements

### Requirement: Risk board from a register
The plugin SHALL provide a `risk-board` skill that turns a risk register, a list or a description into one page with a matrix, the register and the reviews due.

#### Scenario: From a register
- **WHEN** the user gives a register with threats and opportunities
- **THEN** each open risk stands on the matrix of its type at its probability and impact, and the register lists them all, closed ones included

### Requirement: The score is computed
The page and the validator SHALL compute score and level from probability and impact on the model's scale and thresholds, and SHALL never take them from the model.

#### Scenario: Reassessed on the page
- **WHEN** the person raises the impact of a risk
- **THEN** its place on the matrix, score, level and the findings follow at once

### Requirement: Findings to decide on
The page and the validator SHALL report the same findings: high threats with no response or no owner, overdue reviews, missing strategies, targets that do not improve the assessment, high threats accepted, occurred risks with no response.

#### Scenario: High threat with no owner
- **WHEN** an open threat over the high threshold has no owner
- **THEN** the validator warns and the page lists it under the points to decide, and giving it an owner removes it

### Requirement: Risks edited on the page
The person SHALL be able to change the assessment, the target, the strategy, the response, the owner, the status and the review date, and the changes SHALL be read back into the model.

#### Scenario: Strategy of an opportunity
- **WHEN** the person picks an opportunity
- **THEN** only the strategies of opportunities are offered

### Requirement: Shared look and language
The page SHALL use the shared bar, side panel, tables, marks and token roles only, and SHALL be in Italian or English as `meta.lang` says, Italian when it says nothing.

#### Scenario: Coherent with the agile board
- **WHEN** the reviewer compares the page with an agile board in the same theme and mode
- **THEN** the bar, the side panel, the tables, the chips and the status marks look and behave the same

#### Scenario: Light and dark under another theme
- **WHEN** the sample is shown with the alt theme in light and in dark
- **THEN** every text and mark is readable in both

#### Scenario: Color is never alone
- **WHEN** the page shows the level of a risk
- **THEN** a mark shape or a word says it too

### Requirement: Risks added and removed on the page
The person SHALL be able to add a threat or an opportunity, write its title and statement, and remove a risk, by pointer and keyboard, and to undo each.

#### Scenario: New threat on a cell
- **WHEN** the person double clicks the cell of probability 4 and impact 5 in the threats matrix
- **THEN** an open threat with those values appears there, picked, with its title ready to be typed

#### Scenario: Not hidden by a filter
- **WHEN** the person adds a risk while filters are set
- **THEN** the new risk is visible

#### Scenario: Removed by mistake
- **WHEN** the person removes a risk and presses Undo
- **THEN** the risk is back with all its fields, those not editable on the page included

#### Scenario: Read back
- **WHEN** the person adds a risk, removes another and approves in AskStage
- **THEN** the read-back script writes both into the model and names them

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
