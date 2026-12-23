# status-report-artifact Specification

## Purpose

The status report: where a project stands at the end of a period, for a sponsor who reads one screen and can check the evidence, produced from a data model.

## Requirements

### Requirement: Status report in one screen
The plugin SHALL provide a `status-report` skill that turns a written report, the project's registers or a description into one page whose first view holds the overall health with its reason, the summary, the decisions needed and one card per dimension.

#### Scenario: Read by a sponsor
- **WHEN** the page opens at 1280 by 800
- **THEN** the overall health, its reason and the decisions needed are visible without scrolling

### Requirement: Health with a reason
Every health SHALL have a reason, and the validator SHALL refuse one without it.

#### Scenario: Amber with no reason
- **WHEN** a dimension is amber and has no reason
- **THEN** no page is written and the error names the dimension

### Requirement: Nothing is hidden
A section with nothing to report SHALL say so, and the page SHALL list the sources read and those that could not be read.

#### Scenario: Budget not tracked
- **WHEN** the model holds no budget
- **THEN** the page says the budget is not tracked

### Requirement: Findings to decide on
The page and the validator SHALL report a red health with no decision needed, an overall health better than the worst dimension, and a green dimension that its own figures contradict.

#### Scenario: Late milestone under a green schedule
- **WHEN** the forecast of a milestone not done yet is later than its plan and the schedule is green
- **THEN** the finding names the milestone

### Requirement: Reviewed, not edited
The page SHALL carry no editing code; every element SHALL be open to comments, and the page SHALL print with its three views in sequence.

#### Scenario: Comment on a milestone
- **WHEN** the reader comments on a milestone in AskStage and asks for changes
- **THEN** the answer carries the comment with the milestone's key

### Requirement: Shared look and language
The page SHALL use the shared bar, side panel, tables, marks and token roles only, and SHALL be in Italian or English as `meta.lang` says, Italian when it says nothing.

#### Scenario: Coherent with the agile board
- **WHEN** the reviewer compares the page with an agile board in the same theme and mode
- **THEN** the bar, the side panel, the tables, the chips and the status marks look and behave the same

#### Scenario: Light and dark under another theme
- **WHEN** the sample is shown with the alt theme in light and in dark
- **THEN** every text and mark is readable in both

#### Scenario: Color is never alone
- **WHEN** the page shows a health or a trend
- **THEN** a mark shape or a word says it too
