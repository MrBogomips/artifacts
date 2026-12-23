# agile-board-artifact Specification

## Purpose

The agile board: a planning page of sprints, roadmap, progress and allocation, produced from a data model and edited on the page.

## Requirements

### Requirement: Agile board from a plan
The plugin SHALL provide an `agile-board` skill that turns a plan or backlog into one page with sprints against capacity, a roadmap with epics and releases, progress and people allocation, and SHALL show the findings to decide on.

#### Scenario: Over-allocated sprint
- **WHEN** a sprint's estimates exceed a person's capacity
- **THEN** the page lists it among the points to decide

### Requirement: Shared page and look
The board SHALL use the shared bar, side panel, themes and comments, with the shared token roles only.

#### Scenario: Coherent with a diagram
- **WHEN** the reviewer compares a board and an ERD page in the same theme and mode
- **THEN** the bar, the side panel, the tables and the chips look and behave the same

#### Scenario: Light and dark under another theme
- **WHEN** the sample board is shown with the alt theme in light and in dark
- **THEN** every text and mark is readable in both

### Requirement: Language of the model
The board's interface SHALL be in Italian or English as `meta.lang` says, Italian when it says nothing.

#### Scenario: English board
- **WHEN** `meta.lang` is `en`
- **THEN** every label of the page, the shared ones included, is in English
