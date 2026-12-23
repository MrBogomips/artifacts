## MODIFIED Requirements

### Requirement: Recorded project theme
A project's theme SHALL be recorded as one line `- artifacts theme: <theme>` under a `## Artifacts` section of the project's instructions file, where `<theme>` is `default`, `alt` or the path of a theme file relative to the project root. The page assembler SHALL read the line when no theme is named, so every artifact skill produces its page with the recorded theme without reading the line itself.

#### Scenario: Recorded theme is reused
- **WHEN** the project's instructions file holds `- artifacts theme: alt` and the user asks for a class diagram without naming a theme
- **THEN** the page is produced with the alt theme and the user is asked nothing about the theme

#### Scenario: Recorded theme file
- **WHEN** the line names `docs/brand-theme.css` and the session's working directory is a subfolder of the project
- **THEN** the page is produced with the theme file at that path from the project root

### Requirement: Theme asked on first use
When the assembler reports that no theme is recorded, or that the recorded theme file is gone, and the session can ask the user, an artifact skill SHALL ask once which theme the project's artifacts use, offering `default`, `alt` and the path of a project theme file, and SHALL say in which file the answer will be recorded.

#### Scenario: First artifact in a project
- **WHEN** the user asks for an ERD in a project whose instructions file has no theme line
- **THEN** the skill asks which theme to use, naming the three choices and the file the answer goes in, before producing the page

#### Scenario: Second artifact asks nothing
- **WHEN** the user then asks for a sequence diagram in the same project
- **THEN** no theme question is asked and the page is produced with the recorded theme

### Requirement: Non-interactive runs
When the session cannot ask the user (a headless run, an evaluation run, a session without a tool to ask questions) and the assembler reports that no theme is recorded, an artifact skill SHALL name `default` and SHALL NOT write the line.

#### Scenario: Evaluation run
- **WHEN** `evals/run.sh` runs a case with the plugin in a sandbox with no instructions file
- **THEN** the page is produced with the default theme and no instructions file is created or changed

### Requirement: One shared text for every artifact skill
The rules of the theme choice SHALL live in one shared reference of the plugin, and every artifact skill SHALL point to it in one step that reads it only when the assembler reports no usable recorded theme or the user asks to change the project's theme. The structural tests SHALL fail when an artifact skill does not point to it or when it is missing.

#### Scenario: A skill without the pointer
- **WHEN** an artifact skill's `SKILL.md` does not name the shared theme reference
- **THEN** `bash tests/run-structural-tests.sh` fails and names that `SKILL.md`

#### Scenario: Reference not loaded when the line exists
- **WHEN** the line names a usable theme
- **THEN** the skill produces the page without reading the shared theme reference
