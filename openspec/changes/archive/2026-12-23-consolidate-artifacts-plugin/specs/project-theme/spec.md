## MODIFIED Requirements

### Requirement: Recorded project theme
A project's theme SHALL be recorded as one line `- artifacts theme: <theme>` under a `## Artifacts` section of the project's instructions file, where `<theme>` is `default`, `alt` or the path of a theme file relative to the project root. The page assembler SHALL read the line when no theme is named, so every artifact skill produces its page with the recorded theme without reading the line itself.

#### Scenario: Recorded theme is reused
- **WHEN** the project's instructions file holds `- artifacts theme: alt` and the user asks for a class diagram without naming a theme
- **THEN** the page is produced with the alt theme and the user is asked nothing about the theme

#### Scenario: Recorded theme file
- **WHEN** the line names `docs/brand-theme.css` and the session's working directory is a subfolder of the project
- **THEN** the page is produced with the theme file at that path from the project root
