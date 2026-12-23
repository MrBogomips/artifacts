## ADDED Requirements

### Requirement: Exploration runs on request
An exploration of an artifact type, made of a brief, three sketches and the person's choice, SHALL run only when the person asks for it, whatever the type, anchors of other types included. No change SHALL require one.

#### Scenario: New type requested
- **WHEN** a person asks for a new artifact type and does not ask for an exploration
- **THEN** the work goes to the proposal and no sketch runs

#### Scenario: Exploration asked for
- **WHEN** the person asks for an exploration of an artifact type
- **THEN** the brief is asked for and the three sketches are produced before the proposal for that type is written

### Requirement: The proposal states the chosen sketch
When an exploration ran, the proposal SHALL carry an Exploration section that cites the issue and states the chosen sketch, the hints, the features kept, how each feature maps to a role of the visual contract's vocabulary (reused or missing), and what is deliberately left out. A sketch's own colors, fonts and sizes SHALL NOT carry into the proposal.

#### Scenario: Missing role named
- **WHEN** the chosen sketch shows a feature no role of the vocabulary covers
- **THEN** the Exploration section names it as a missing role, to be decided by the person, and does not copy the sketch's styling

#### Scenario: Proposal without exploration
- **WHEN** a proposal adds an artifact type for which no exploration was asked
- **THEN** it has no Exploration section and can be approved

## MODIFIED Requirements

### Requirement: Sketch prompts seed the testbed
When the person asks for both an exploration and an evaluation of a type, the complex sketch prompt SHALL be the first draft of its complex testbed case, and the easy and medium cases SHALL be written from the brief by reducing that prompt to a subset of its features. All three SHALL be revised with the person's hints before the baseline is measured, and the sketch runs SHALL NOT count as the baseline.

#### Scenario: Baseline after the revision
- **WHEN** the testbed of an explored type is written for an evaluation
- **THEN** its complex case starts from the sketch prompt revised with the hints, its easy and medium cases ask for a subset of that prompt's features, and its baseline is measured by the evaluation command, not taken from the sketches

## REMOVED Requirements

### Requirement: Exploration precedes a new artifact skill
**Reason**: No change requires an exploration.
**Migration**: Records on existing issues stay as they are.

### Requirement: The proposal adapts the chosen sketch to the design
**Reason**: The Exploration section exists only when an exploration ran.
**Migration**: Archived proposals are unchanged.
