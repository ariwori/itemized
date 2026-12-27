## ADDED Requirements

### Requirement: Stock board footer text
Signed-in and read-only stock boards SHALL show an optional administrator-defined footer text before the current date and time in the fixed bottom clock. Administrators SHALL be able to set, edit, or clear this text in Board Management, with a maximum of 60 characters. The text SHALL wrap within the clock on narrow screens without causing horizontal overflow.

#### Scenario: Display configured footer text
- **WHEN** an administrator has saved a footer text
- **THEN** signed-in and read-only stock boards show it before the date and time
- **AND** the footer text is whitespace-normalized

#### Scenario: Clear footer text
- **WHEN** an administrator saves an empty footer text
- **THEN** stock boards show only the date and time

#### Scenario: Read a long footer text on a phone
- **WHEN** a stock board loads a footer text that does not fit on one line at a narrow viewport
- **THEN** the text wraps inside the centered bottom clock
- **AND** the date and time remain visible and the board does not scroll horizontally
