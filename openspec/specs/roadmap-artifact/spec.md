# roadmap-artifact Specification

## Purpose

The roadmap: initiatives and milestones on lanes over time, produced from a data model and rearranged directly on the page.

## Requirements

### Requirement: Roadmap from a description or a plan
The plugin SHALL provide a `roadmap` skill that turns a description, a list of initiatives or a written roadmap into one page with initiatives as bars on lanes, milestones and today.

#### Scenario: Overlapping initiatives
- **WHEN** two initiatives of a lane overlap in time
- **THEN** both bars are whole and readable, one under the other

### Requirement: Bars moved and resized directly
The person SHALL be able to move a bar in time or to another lane, and to lengthen or shorten it from either end, by pointer, touch and keyboard, and SHALL see the new dates while doing it.

#### Scenario: Lengthen
- **WHEN** the person drags the right edge of a bar two weeks later with the week snap
- **THEN** its end moves by two weeks, its start stays, and no other bar changes its dates

#### Scenario: Another lane
- **WHEN** the person drops a bar on another lane
- **THEN** it belongs to that lane and takes its color

#### Scenario: Change of mind
- **WHEN** the person presses Esc while dragging, or Undo after the drop
- **THEN** the bar is where it was

#### Scenario: Keyboard only
- **WHEN** the person focuses a bar and presses Shift and the right arrow
- **THEN** its end moves by one snap unit and the new dates are announced

### Requirement: Changes return to the model
The changes made on the page SHALL come back to the model from an AskStage answer, a saved page or the copied text.

#### Scenario: Read back
- **WHEN** the person moves a bar and approves in AskStage
- **THEN** the read-back script writes its new dates and lane into the model and nothing else

### Requirement: Impossible roadmaps are refused
The validator SHALL refuse an end before its start, an unknown lane and repeated ids, and SHALL name the element. The page SHALL NOT let an edit lead to such a model.

#### Scenario: End before start
- **WHEN** the person types an end earlier than the start
- **THEN** the change is not taken and the page says why

### Requirement: Shared look and language
The page SHALL use the shared bar, side panel, tables, marks and token roles only, and SHALL be in Italian or English as `meta.lang` says, Italian when it says nothing.

#### Scenario: Coherent with the schedule
- **WHEN** the reviewer compares the page with a schedule in the same theme and mode
- **THEN** bars, diamonds, axis, status marks and the today line look the same

#### Scenario: Light and dark under another theme
- **WHEN** the sample is shown with the alt theme in light and in dark
- **THEN** every text and mark is readable in both

#### Scenario: Color is never alone
- **WHEN** an initiative is late or at risk
- **THEN** a mark shape says it on the bar and a word in the panel and in the list

### Requirement: Initiatives and milestones added and removed
The person SHALL be able to add and remove initiatives and milestones on the page, by pointer, touch and keyboard, and to undo it.

#### Scenario: New initiative
- **WHEN** the person adds an initiative from the strip or with a double click on a lane
- **THEN** a bar appears on that lane, picked, with its name ready to be typed

#### Scenario: Removed by mistake
- **WHEN** the person presses Delete on a focused bar and then Undo
- **THEN** the bar is back with its dates, lane, status and owner
