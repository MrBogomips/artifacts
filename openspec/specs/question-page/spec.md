# question-page Specification

## Purpose

How an artifact page behaves as a question on an AskStage board: the decision and the comments it returns, and the look it takes from the board. The same page works on its own with none of this.

## Requirements

### Requirement: Controls look like the board's
In the question mode the bar, the side panel and the decision buttons SHALL take the board's look from the tokens it sends: its fonts, corner radii, field border and accent ink, with quiet buttons, a ring in the ink on a chosen value and a box with a tick for a switch. A token the board does not send SHALL fall back to a token of the page's theme. The drawing SHALL keep its own roles.

#### Scenario: Board theme with an accent
- **WHEN** the board's theme sends a violet ink
- **THEN** the chosen detail level, the pressed panel button, the pressed decision and the focus outline use that ink, and the drawing's group colors do not change

#### Scenario: Opened on its own
- **WHEN** the same page is opened outside a board
- **THEN** its controls look as the page's theme defines them

### Requirement: Type follows the board's
In the question mode the bar and the panel SHALL use the board's type sizes: 15px for text, 13px for small text and controls, 11.5px for mono labels. The drawing SHALL be set in the board's fonts, measured in them, and keep its own sizes.

#### Scenario: Board with its own font
- **WHEN** the board's theme names a sans font other than the page's
- **THEN** the controls and the drawing are set in it, and every label of the drawing fits its node

### Requirement: The board's neutrals replace token values
In the question mode the board's neutral colors SHALL replace the values of existing tokens at run time: `--canvas` from `surface`, `--surface` from `ground`, `--ink` from `text`, `--ink-2` from `muted`, `--grid` from `line`, and `--node` from `ground` in light and `surface` in dark. A token the board does not give SHALL go back to the theme's value.

#### Scenario: Token dropped
- **WHEN** a later state no longer gives `line`
- **THEN** `--grid` takes the theme's value again

#### Scenario: Neutrals applied
- **WHEN** the board gives its neutral colors
- **THEN** the page ground, the panel, the text and the hairlines take them through their tokens

### Requirement: The page follows what the board holds
The page SHALL NOT say the answer is confirmed before the board's state holds it. When the board's session is closed or the question takes no more answers, the page SHALL say so and disable the decision and the comment field.

#### Scenario: Comment added after confirming
- **WHEN** a comment changes after the board holds an answer
- **THEN** the page says the change is not confirmed yet

#### Scenario: Session closed
- **WHEN** the board reports the session closed
- **THEN** the page says so and nothing more can be sent

### Requirement: The host is detected
The same page SHALL work on its own and as a question page in AskStage, with no option to set. The page SHALL tell its parent window that it is ready, and SHALL turn the question mode on only when that parent answers with an AskStage state. It SHALL accept messages from its parent window only.

#### Scenario: Opened as a file or published
- **WHEN** a page is opened on its own or in a host that sends no AskStage state
- **THEN** it behaves as a standalone page: no decision bar and no comment field

#### Scenario: Inside AskStage
- **WHEN** AskStage shows the page and answers its ready message with a state
- **THEN** the board does not report that the page failed to start, and the page shows the decision bar and offers comments

#### Scenario: Foreign message
- **WHEN** a message arrives from a window that is not the parent
- **THEN** the page ignores it

### Requirement: Comments on any element
In the question mode the viewer SHALL be able to comment on any node or connector, at most 15 comments of 600 characters each. A commented element SHALL carry a numbered mark in the mark role. Each comment SHALL be tied to a stable key that refers to the model, `node:<id>` or `link:<id>`, using the model's own names and ids; a connector without an id SHALL be `link:<from>-><to>`, with `#2` for a second one between the same ends.

#### Scenario: Comment on a node
- **WHEN** the viewer picks a node and writes a comment
- **THEN** the node carries a numbered mark and the comment is held under that node's key

#### Scenario: Two connectors between the same ends
- **WHEN** a model holds two connectors without ids from `a` to `b` and both are commented
- **THEN** their keys are `link:a->b` and `link:a->b#2`

#### Scenario: Keys survive a new page
- **WHEN** the page is produced again from the same model
- **THEN** every element has the same key

#### Scenario: Coherent across types
- **WHEN** the reviewer compares a commented ERD page and a commented class diagram page in the same theme and mode
- **THEN** the comment field, the numbered mark and the decision bar look and behave the same

### Requirement: The board's send keys typed in the page
In the question mode Cmd+Shift+Enter (Ctrl+Shift+Enter off a Mac) typed in the page SHALL ask for changes with the comments and edits written so far and give the focus back to the board. With nothing written it SHALL do nothing, and it SHALL never approve.

#### Scenario: From the comment field
- **WHEN** the viewer writes a comment and presses the keys in the field
- **THEN** the page hands over a request for changes with that comment, and the next key goes to the board

#### Scenario: Nothing written
- **WHEN** the viewer presses the keys with no comment and no edit
- **THEN** no answer is handed over

### Requirement: One decision
In the question mode the page SHALL offer two decisions, approve and ask for changes. The answer SHALL be `{decision: "approve"|"changes", comments: [{key, element, text}]}` with a summary that names the decision and the number of comments, and SHALL be sent only from the person's click.

#### Scenario: Approve with comments
- **WHEN** the viewer has written two comments and clicks approve
- **THEN** the answer carries `approve` and both comments, with the summary "Approved, 2 comments"

### Requirement: The board's mode and neutral colors
In the question mode the page SHALL take the board's light or dark mode and SHALL hide its Dark mode toggle. Group, key, status and mark colors, fonts and geometry SHALL stay the theme's.

#### Scenario: Board switches to dark
- **WHEN** the board sends a dark state
- **THEN** the whole page takes dark mode with the board's neutrals, and the drawing keeps the theme's dark group, key and mark colors

#### Scenario: Non-default theme
- **WHEN** a page produced with the alternate theme is shown in the board in light and in dark
- **THEN** it is complete and legible in both, with the alternate theme's geometry and group colors and the board's fonts and neutrals

### Requirement: Fits the board's frame
In the question mode the page SHALL report its size to the board when it changes, SHALL keep the zoom controls of its drawing, and SHALL keep panning, wheel and pinch inside its drawing frame. It SHALL work where storage is unavailable and SHALL load scripts only from the allowed CDNs.

#### Scenario: Sandboxed frame
- **WHEN** the page runs in a sandboxed frame with an opaque origin
- **THEN** it draws and answers with no error from storage or origin

#### Scenario: Size reported
- **WHEN** the page's size changes inside the board
- **THEN** the board receives the new size
