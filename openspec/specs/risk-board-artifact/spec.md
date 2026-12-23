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
