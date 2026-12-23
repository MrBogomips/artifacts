## ADDED Requirements

### Requirement: Performance of a skill with several types
The Performance section of a skill of several types SHALL be one table with a row per adopted type: tokens, time and cost of both arms with the change, the date and the plugin version the figures were measured on, or "not measured" with the validation date and plugin version. An adopted evaluation's figures SHALL stay until a new one is adopted.

#### Scenario: Older figures after a new version
- **WHEN** a later change raises the plugin version and adopts no new evaluation
- **THEN** each measured row still shows its figures and the plugin version they were measured on

#### Scenario: Measured and validated types together
- **WHEN** a skill has a measured type and a validated one
- **THEN** its one table holds a row with figures for the first and a row reading "not measured" for the second

### Requirement: Testbed per evaluated type
Every evaluated artifact type SHALL have a testbed, `evals/<type>/`, of at least three eval cases of increasing difficulty: easy, medium and complex. Each case SHALL ask for a concrete deliverable that both arms can produce, and SHALL carry mechanical checks on it. A type that is not evaluated SHALL have its sample model in place of a testbed.

#### Scenario: ERD testbed coverage
- **WHEN** the ERD testbed is listed
- **THEN** it holds an easy case (a few entities from a short description), a medium case (a larger model from prose, with groups and optional relationships) and a complex case (from SQL DDL, with composite keys, the cardinalities a script can express, a self-relationship, groups, and both owned and referenced relationships)

#### Scenario: Deliverable both arms can produce
- **WHEN** a case prompt is read
- **THEN** it names the deliverable and where to write it, such as a self-contained HTML page at a given file name, and does not mention the plugin or its skills

#### Scenario: Validated type evaluated on request
- **WHEN** the person asks for an evaluation of a type that has no testbed
- **THEN** its testbed is written first, its complex case starting from the source of the sample model, and the evaluation then runs as for any evaluated type

### Requirement: Performance of a validated type
For a type validated without evaluation, the Performance section SHALL be generated from its validation entry, never written by hand: it SHALL state that the type is not measured and give the validation date and plugin version. When the entry names an anchor, it SHALL also name the anchor and link to the anchor's documentation.

#### Scenario: Validated type not measured
- **WHEN** the structural tests regenerate the Performance section for a type validated without evaluation and without an anchor
- **THEN** it says the type is not measured, gives the validation date and plugin version, names no anchor, and is identical to the section in the skill's README

#### Scenario: Anchor named
- **WHEN** the validation entry names an anchor
- **THEN** the section also names the anchor with a link to its documentation

### Requirement: Types summary in the repository README
The repository README SHALL carry a skills table with one row per adopted artifact type: its name linked to its skill's documentation page, the one-line summary from the type's metadata, the total token and time reductions and the date of the adopted evaluation. A type validated without evaluation SHALL show "not measured" and its validation date, with its anchor when named. The rows SHALL come from the same data as the Performance sections.

#### Scenario: New type appears in the summary
- **WHEN** a type's evaluation is adopted and the documentation step runs
- **THEN** the README skills table has a row for that type with the reductions of that evaluation

#### Scenario: Validated type appears in the summary
- **WHEN** a type is validated and the documentation step runs
- **THEN** the README skills table has a row for that type reading "not measured" for tokens and time, with the validation date

### Requirement: Evaluation runs on request
A change SHALL run the performance evaluation only when the person asks for one, whatever it changes: a new artifact type, an anchor of other types, or an existing skill. No change SHALL run it on its own. A change that runs none SHALL keep each type's last adopted entry in the documentation page and the README skills table.

#### Scenario: Existing skill changed
- **WHEN** a change adds view options to the ERD skill, a major refactoring included, and the person asks for no evaluation
- **THEN** no evaluation and no baseline run, and the ERD skill's Performance section and README row still show its last adopted evaluation

#### Scenario: New artifact type
- **WHEN** a change adds an artifact type and the person asks for no evaluation
- **THEN** no evaluation and no baseline run, and the type is gated by its validated sample page

#### Scenario: Evaluation asked for
- **WHEN** the person asks for an evaluation of a change
- **THEN** the change is evaluated and gated on the recorded decision

### Requirement: Validation gates a new artifact type
A change that adds an artifact type and runs no evaluation SHALL NOT be archived until the type's validation is recorded with the decision `adopt` and the documentation page and the README skills table show it as not measured. Several types added by one change SHALL each have their own entry.

#### Scenario: New type not validated
- **WHEN** a change adds an artifact type whose visual review passed but whose `RESULTS.md` has no validation entry with the decision `adopt`
- **THEN** the change is not archived

## MODIFIED Requirements

### Requirement: Performance in the skill's documentation
Every artifact skill with an adopted type SHALL have a documentation page, `skills/<skill>/README.md`, describing its capabilities and carrying one Performance section, generated from each type's newest adopted entry and never written by hand. For a skill of one measured type it SHALL show the date, plugin version, model and effort, runs per arm, the per-case and total table of tokens, time and cost for both arms with the change, the classification and the decision.

#### Scenario: Same format for every skill
- **WHEN** the Performance figures of two measured types are compared
- **THEN** they use the same column names and number formats, and differ only in their values and cases

#### Scenario: Section matches the evaluation
- **WHEN** the structural tests regenerate a skill's Performance section from the adopted entries of its types
- **THEN** the result is identical to the section in the skill's README

### Requirement: Evaluation gates a skill change
A change whose evaluation the person asked for SHALL state its testbed and targets in its proposal, or add them when the request comes later, SHALL measure the baseline before the build when the request comes before it, and SHALL NOT be archived until an evaluation of its final version is recorded with the person's decision `adopt` and the documentation page and the README skills table show that evaluation. Any other change needs no evaluation to be archived.

#### Scenario: Archive blocked
- **WHEN** a change whose evaluation was asked for has passed the visual review but its final evaluation has no recorded decision, or the decision is `rework` or `reject`
- **THEN** the change is not archived

#### Scenario: Documentation missing
- **WHEN** an evaluation is adopted but its Performance section or README row is missing or out of date
- **THEN** the structural tests fail and the change is not archived

## REMOVED Requirements

### Requirement: Testbed per artifact skill
**Reason**: Testbeds are per artifact type, and several types can share a skill.
**Migration**: Existing testbed folders stay where they are.

### Requirement: Performance of a derived skill
**Reason**: Every new type is validated, derived or not.
**Migration**: Existing validation entries stay valid.

### Requirement: Skills summary in the repository README
**Reason**: The table has one row per artifact type, not per skill.
**Migration**: Run `python3 evals/kpi.py doc`.

### Requirement: When an evaluation runs
**Reason**: No change runs an evaluation on its own.
**Migration**: Adopted evaluations stay documented.

### Requirement: Validation gates a derived skill
**Reason**: Validation gates every new type.
**Migration**: Existing validation entries stay valid.
