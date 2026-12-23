# skill-evaluation Specification

## Purpose
Measures whether an artifact skill makes its artifact cheaper to produce: the same prompts run with and without the plugin, compared on wall-clock time and tokens consumed. The measurement is automatic and deterministic; the judgement of quality and the decision to adopt the skill belong to a person.

## Requirements

### Requirement: Two isolated arms
Each case SHALL run in two arms with the same prompt, the same pinned model and the same effort: with the plugin loaded, and a baseline with no plugin. Every run SHALL start from a fresh, isolated environment with no user settings, instructions, memory, other plugins or servers.

#### Scenario: Baseline has no plugin
- **WHEN** the baseline arm runs a case
- **THEN** no skill of the plugin is available to it, and nothing else differs from the plugin arm

#### Scenario: Model and effort recorded
- **WHEN** an evaluation runs
- **THEN** the report states the model and the effort level both arms ran at, and says so explicitly when the effort could not be pinned

### Requirement: Repetitions
Each case SHALL run two times per arm, and KPIs SHALL be reported as the median with the minimum and maximum, because single runs vary too much to compare.

#### Scenario: Spread reported
- **WHEN** an evaluation finishes
- **THEN** each KPI of each case and arm shows median, minimum and maximum over its runs

#### Scenario: Default repetitions
- **WHEN** a developer runs the evaluation command without a runs option
- **THEN** every case runs two times with the plugin and two times without it

### Requirement: Time KPI
Time SHALL be the wall-clock duration of a run, from the session's start to its final result, in milliseconds.

#### Scenario: Time per run
- **WHEN** a run finishes
- **THEN** its duration is taken from the session's own result record, not from the time the evaluation tool spent around it

### Requirement: Token KPI
Tokens consumed SHALL be the sum, over every model the session used including subagents, of input, cache-creation input, cache-read input and output tokens. Output tokens and cost in US dollars SHALL be reported beside it.

#### Scenario: Subagent tokens counted
- **WHEN** a run delegates work to a subagent on another model
- **THEN** that model's tokens are included in the run's total

### Requirement: Cost is measured, not capped
Evaluation runs SHALL NOT be stopped by a cost ceiling and SHALL NOT wait for a cost confirmation. The cost of every run, case, arm and the whole evaluation SHALL be reported.

#### Scenario: Cost in the report
- **WHEN** an evaluation finishes
- **THEN** the report shows the cost per case and arm and the total cost of the evaluation

### Requirement: Mechanical checks
Every run SHALL be checked mechanically, without a model as judge: the deliverable exists, it contains each expected name, and in the plugin arm the plugin's skill was used. The results SHALL appear in the report as facts per run.

#### Scenario: Skill not triggered
- **WHEN** a plugin run completes without using the plugin's skill
- **THEN** the report flags that run, and the case cannot meet the target

#### Scenario: Deliverable missing
- **WHEN** a run ends without writing its deliverable
- **THEN** the report flags that run as failing its checks

### Requirement: Quality is judged by a person
The quality of the deliverables SHALL be judged by a person, not by the evaluation. The report SHALL list every deliverable of both arms with a path to a kept copy, so the person can open and compare them.

#### Scenario: Deliverables kept for review
- **WHEN** an evaluation finishes and its temporary folders are removed
- **THEN** a copy of every deliverable remains under the ignored results folder, and the report lists the path of each one by case, arm and run

### Requirement: Deterministic, structured report
The evaluation SHALL produce a structured report, in a machine-readable form and a readable table, computed only from the recorded runs. The same recorded runs SHALL always produce the same report.

#### Scenario: Same input, same report
- **WHEN** the report is computed twice from the same recorded runs
- **THEN** the two reports are identical

### Requirement: Effectiveness targets
The default targets SHALL be, summed over the testbed's cases, median tokens at least 20% lower and median time at least 20% lower than the baseline's. A skill's proposal MAY set stricter targets, never looser ones.

#### Scenario: Stricter target in a proposal
- **WHEN** a skill's proposal sets a token target of 50%
- **THEN** its evaluation classifies against 50% for tokens and the default for time

### Requirement: Effectiveness classification
The report SHALL classify the skill as `meets target` (both targets met, no case worse on either KPI, every plugin run passing its checks), `below target` (some reduction, but not `meets target`, naming each unmet target, worse case and flagged run), `no benefit` (no reduction on either KPI) or `incomplete` (a run produced no result record).

#### Scenario: Significant reduction
- **WHEN** the plugin arm totals 60,000 tokens and 70 seconds against a baseline of 90,000 tokens and 100 seconds, with no case worse and every check passed
- **THEN** the classification is `meets target`

#### Scenario: Borderline result
- **WHEN** tokens drop by 30% but time drops by 12%
- **THEN** the classification is `below target`, naming the time target as unmet

#### Scenario: One case regresses
- **WHEN** the totals meet both targets but one case takes longer with the plugin than without
- **THEN** the classification is `below target` and names that case

### Requirement: Adoption is a person's decision
Whether a skill is adopted SHALL be decided by a person who has read the report and reviewed the deliverables. The decision (`adopt`, `rework` or `reject`) and its reason SHALL be recorded with the evaluation. The classification informs the decision and does not replace it, most of all when the result is borderline.

#### Scenario: Borderline skill adopted
- **WHEN** the classification is `below target` and the person, having compared the deliverables, records `adopt` with a reason
- **THEN** the skill counts as adopted and the reason is kept with the results

### Requirement: One command
The repository SHALL provide one command that runs a skill's testbed and prints the report: per case and in total, both KPIs for both arms, the reductions, the cost, the mechanical checks, the deliverable paths and the classification.

#### Scenario: Running the ERD evaluation
- **WHEN** a developer runs the evaluation command for the ERD skill
- **THEN** it prints the report, and exits non-zero only when the evaluation could not run or is `incomplete`

### Requirement: Recorded results
Each evaluation SHALL write a summary to the repository with the date, the plugin version, the model, the effort, the Claude Code version, every KPI, the cost, the classification and a place for the person's decision. The summary SHALL contain no absolute paths, user names or transcripts; raw run data and the kept deliverables SHALL NOT be committed.

#### Scenario: Summary is shareable
- **WHEN** an evaluation summary is written
- **THEN** it can be committed to a public repository as is, and raw results stay in an ignored folder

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
