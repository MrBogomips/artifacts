## RENAMED Requirements

- FROM: `### Requirement: Plugin manifest at the repository root`
- TO: `### Requirement: Plugin in its own folder`

## MODIFIED Requirements

### Requirement: Plugin in its own folder
The plugin SHALL be the folder `plugins/artifacts/` of the repository: it SHALL contain `.claude-plugin/plugin.json` with a name, a semantic version, a description, an author and a license, and everything its components need. The repository root SHALL NOT be a plugin.

#### Scenario: Manifest is valid
- **WHEN** the structural tests read `plugins/artifacts/.claude-plugin/plugin.json`
- **THEN** it parses as JSON and has a non-empty `name`, `version` in `MAJOR.MINOR.PATCH` form, `description`, `author` and `license`

#### Scenario: The folder works alone
- **WHEN** the folder is copied outside the repository and a page is produced from a model with the copy
- **THEN** the page is identical to the one produced inside the repository

#### Scenario: Manifest at the root
- **WHEN** the repository root contains `.claude-plugin/`
- **THEN** the structural tests fail and name the folder

### Requirement: Development harness is not shipped
The plugin's folder SHALL hold only the plugin: its manifest, `skills/`, `shared/`, its README and its license. Nothing outside the folder SHALL be required by a plugin component at run time, and no development file (harness, specifications, tests, evaluations, documentation site) SHALL be inside it.

#### Scenario: No component reaches into the harness
- **WHEN** the structural tests search the plugin's skills and shared files
- **THEN** none references a path under `.claude/`, `.agents/`, `openspec/`, `tests/`, `evals/`, `site/` or `_agents_workspace/`

#### Scenario: Unexpected entry in the plugin's folder
- **WHEN** the plugin's folder contains an entry other than its manifest folder, `skills/`, `shared/`, `README.md` and `LICENSE`
- **THEN** the structural tests fail and name the entry

### Requirement: One marketplace
The plugin SHALL be named `artifacts` and the repository SHALL NOT publish a marketplace manifest of its own, so that a user never sees the plugin twice.

#### Scenario: Marketplace manifest present
- **WHEN** a `.claude-plugin/marketplace.json` exists at the repository root or in the plugin's folder
- **THEN** the structural tests fail and name the file
