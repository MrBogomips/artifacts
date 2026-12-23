# schedule-artifact Specification

## Purpose

The schedule: a project's activities over time with their dependencies, milestones, baseline and critical path, produced from a data model and edited on the page.

## Requirements

### Requirement: Schedule from a plan
The plugin SHALL provide a `schedule` skill that turns a schedule register, an exported plan or a description into one page with a Gantt, the milestones and the critical path.

#### Scenario: Plan with a baseline
- **WHEN** the model holds a baseline
- **THEN** the Gantt shows it under each bar and the milestones show their variance in working days

### Requirement: Dates and critical path are computed
The page and the validator SHALL compute dates, float and critical path from durations, dependencies, calendar, constraints and progress, with the same results.

#### Scenario: What if it takes longer
- **WHEN** the person makes a critical activity five days longer
- **THEN** the dates that depend on it, the end of the plan, the float and the critical path follow at once

#### Scenario: Same result on both sides
- **WHEN** the shared cases run in the validator and in the page's module
- **THEN** every date and float is the same

### Requirement: Impossible plans are refused
The validator SHALL refuse a dependency cycle, an unknown predecessor and dates out of order, and SHALL name the activities concerned.

#### Scenario: Cycle
- **WHEN** three activities depend on one another in a circle
- **THEN** no page is written and the error names the three

### Requirement: Findings to decide on
The page and the validator SHALL report the same findings: deadlines that cannot be met, milestones not reached yet and later than their baseline, open ends, work due at the status date and not finished.

#### Scenario: Deadline missed
- **WHEN** an activity's early finish is after its deadline
- **THEN** the finding says by how many working days

### Requirement: Plan edited on the page
The person SHALL be able to change duration, progress, start constraint and deadline; the baselines SHALL NOT be editable.

#### Scenario: Changes read back
- **WHEN** the person changes a duration and approves in AskStage
- **THEN** the read-back script writes that duration into the model and nothing that is computed

### Requirement: Shared look and language
The page SHALL use the shared bar, side panel, tables, marks and token roles only, and SHALL be in Italian or English as `meta.lang` says, Italian when it says nothing.

#### Scenario: Coherent with the agile board
- **WHEN** the reviewer compares the page with an agile board in the same theme and mode
- **THEN** the bar, the side panel, the tables, the chips and the status marks look and behave the same

#### Scenario: Light and dark under another theme
- **WHEN** the sample is shown with the alt theme in light and in dark
- **THEN** every text and mark is readable in both

#### Scenario: Color is never alone
- **WHEN** the page shows a critical activity
- **THEN** a mark shape or a word says it too
