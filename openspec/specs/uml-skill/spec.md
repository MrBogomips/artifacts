# uml-skill Specification

## Purpose

One skill for every UML diagram type: how a request reaches its type, what the types share, and how a type is added.

## Requirements

### Requirement: One skill for the UML types
The plugin SHALL provide one skill, `uml`, that serves the class, object, package, sequence, use case and communication diagram types, in place of one skill per type. The ERD SHALL stay a skill of its own. Type names, model formats and model file names SHALL NOT change.

#### Scenario: Skills of the plugin
- **WHEN** the structural tests list the plugin's skills
- **THEN** they include `uml` and `erd`, and no `uml-*-diagram` skill exists

#### Scenario: Existing model file
- **WHEN** the user asks to change a diagram whose model was written by the former `uml-object-diagram` skill
- **THEN** the `uml` skill edits it and produces the page, and the model needs no change

### Requirement: A request reads two files
The `uml` skill's `SKILL.md` SHALL hold the steps common to all types and a table that routes a request to one reference per type, `references/<type without the uml- prefix>.md`, which holds how to model from each source and the model format. A request SHALL need no other type's reference, except when it converts from that type.

#### Scenario: Class diagram request
- **WHEN** the user asks for a class diagram
- **THEN** the skill reads `SKILL.md` and `references/class-diagram.md` and no other type's reference

#### Scenario: Object or class
- **WHEN** the user asks for an "instance diagram"
- **THEN** the skill routes it to the object diagram reference, not to the class diagram's

### Requirement: One description per type
Each artifact type SHALL be described once, in `assets/<type>.json`: its one-line summary, its model file suffix, the external scripts it needs by name and its shared scripts. External scripts SHALL be pinned, URL and digest, in one shared list. The command of capability `artifact-page` SHALL produce the page of every type from that description.

#### Scenario: Unknown library name
- **WHEN** a type names a script that the shared list does not hold
- **THEN** no page is written and the error names the type and the script

#### Scenario: Missing tool
- **WHEN** a UML diagram is asked for and `python3` is not available
- **THEN** the skill says that `python3` is required and produces no partial page
