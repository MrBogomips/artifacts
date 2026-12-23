# project-theme Specification

## Purpose

Lets a project choose once which theme its artifacts are produced with: the first artifact skill used in the project asks, records the answer in the project's instructions file, and every artifact skill reuses it.

## Requirements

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

### Requirement: Answer recorded after the page is produced
The answer SHALL be recorded only after a page has been produced with it. A theme the assembler rejects SHALL NOT be recorded, and the user SHALL be told what was wrong and asked again.

#### Scenario: Incomplete theme file
- **WHEN** the user answers with the path of a theme file that lacks tokens
- **THEN** no page is produced, no line is written, and the user sees the missing tokens and is asked for another theme

#### Scenario: Theme file outside the project
- **WHEN** the user answers with a complete theme file outside the project root
- **THEN** the page is produced with it, no line is written, and the user is told the file must be inside the project to be recorded

### Requirement: Instructions file
The line SHALL go in `AGENTS.md` at the project root when it exists, otherwise in `CLAUDE.md`, otherwise in a new `CLAUDE.md`. The project root SHALL be the root of the working directory's git repository, or the working directory outside a repository. A file that is a symbolic link SHALL NOT be written through: its target is written when it lies inside the project, otherwise nothing is written and the user is told.

#### Scenario: AGENTS.md with a CLAUDE.md link
- **WHEN** the project has `AGENTS.md` and `CLAUDE.md` is a symbolic link to it
- **THEN** the line is written in `AGENTS.md` and the link stays a link

#### Scenario: No instructions file
- **WHEN** the project has neither file
- **THEN** a `CLAUDE.md` is created holding the `## Artifacts` section and the line, and the user is told

#### Scenario: Existing section and line
- **WHEN** the file already has a `## Artifacts` section, or already has the line
- **THEN** the line is added under that section, or replaced where it stands, and every other line of the file is unchanged

### Requirement: Precedence of the request
A theme named in a request SHALL be used for that artifact and SHALL leave a recorded line unchanged. The line SHALL change only when the user asks to change the project's theme. When the line is absent, a theme named in the request SHALL answer the first-use question and be recorded without asking.

#### Scenario: One artifact in another theme
- **WHEN** the line records `default` and the user asks for an ERD "in the alt theme"
- **THEN** that page uses alt and the line still records `default`

#### Scenario: Project theme changed
- **WHEN** the user asks to use the alt theme for the project's artifacts from now on
- **THEN** the line records `alt` and later artifacts use it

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
