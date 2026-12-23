## ADDED Requirements

### Requirement: Proposal of a new artifact type
The proposal of a change that adds an artifact type SHALL name what the type reuses, what it adds (each notation shape mapped to a role of the visual contract, or named as a missing role for the person to decide), its sample case and what is left out. It MAY name an adopted type as anchor. One change MAY add several types, with one visual review. No proposal SHALL require an exploration or an evaluation.

#### Scenario: Object diagram on the class diagram
- **WHEN** a proposal adds an object diagram that reuses the class diagram's layout engine and roles and adds instance boxes and links
- **THEN** it names the reuse, maps each added shape to a role, states the sample case, and may name the class diagram as anchor

#### Scenario: Missing role named
- **WHEN** a type adds a shape no role of the vocabulary covers, such as a three-dimensional node
- **THEN** the proposal names it as a missing role for the person to decide and the visual contract is extended only with that approval

#### Scenario: New layout engine
- **WHEN** a type needs a layout engine no existing type has
- **THEN** the proposal says so among what it adds, and the path is the same: approval, build, visual review, sample validation

#### Scenario: Section incomplete
- **WHEN** a proposal that adds a type names no sample case
- **THEN** it is not approved until the sample case is added

## MODIFIED Requirements

### Requirement: Sample page validated by the person
A new artifact type SHALL be gated by the person's validation of a sample page: one sample model covering every notation feature of the type from a complex source, rendered with the default and the alternate theme. The person SHALL record `Decision: adopt (validated, not measured)` in `evals/<type>/RESULTS.md`, or ask for a fix. A type with an anchor MAY record `Decision: adopt (validated, not measured; derived from <anchor>)`.

#### Scenario: Validated
- **WHEN** the visual review of a new type passes, the skill review too when a `SKILL.md` changed, and the person opens the sample page and accepts it
- **THEN** a validation entry with the date, the plugin version, the sample model's path, the anchor if any and the adopt decision is appended to the type's `RESULTS.md`, and the change can be archived

#### Scenario: Fix asked
- **WHEN** the person asks for changes on the sample page
- **THEN** the builder gets a fix round with the person's notes, at most two fix rounds for the validation, counted apart from the visual review's two, and the sample is validated again

#### Scenario: No measurement
- **WHEN** a new type is validated
- **THEN** no evaluation and no baseline run, unless the person asks for one

#### Scenario: Validation still failing
- **WHEN** the sample is not accepted after the two fix rounds
- **THEN** the change goes back to the spec process and is not archived

### Requirement: Sample model kept with the type
The sample model of a validated type SHALL be committed under `evals/<type>/sample/`, SHALL validate with the type's validator and SHALL hold only neutral names. The sample pages SHALL NOT be committed; they are produced again from the model.

#### Scenario: Sample model invalid
- **WHEN** the structural tests find a sample model that the type's validator rejects, or a validation entry naming a sample that does not exist
- **THEN** the tests fail and name the type

## REMOVED Requirements

### Requirement: A derived skill names an adopted anchor
**Reason**: Every new type now takes the same path, so no anchor is needed to skip anything.
**Migration**: An anchor stays optional in the proposal and in the validation entry. Existing entries stay valid.

### Requirement: Derivation section of the proposal
**Reason**: Replaced by "Proposal of a new artifact type", which applies to every new type.
**Migration**: Archived proposals keep their Derivation sections.

### Requirement: Back to the full path
**Reason**: There is no longer a full path with a mandatory exploration and evaluation.
**Migration**: A validation that still fails after its fix rounds goes back to the spec process.

## RENAMED Requirements

- FROM: `### Requirement: Sample model kept with the skill`
- TO: `### Requirement: Sample model kept with the type`
