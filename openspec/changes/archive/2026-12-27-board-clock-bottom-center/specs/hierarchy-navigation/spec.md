## MODIFIED Requirements

### Requirement: Stock board date, time, and manual refresh
Signed-in and read-only stock boards SHALL show the current local date and time in a fixed, centered footer at the bottom of the board, updating at the next minute. Signed-in boards SHALL provide a manual refresh control that reloads current stock without clearing the cards while loading.

#### Scenario: Read the current date and time on a board
- **WHEN** a stock board is open
- **THEN** its footer shows the current local date and time formatted for the active interface language
- **AND** the footer remains fixed at the bottom center while the content scrolls
- **AND** the displayed time advances when the next minute begins

#### Scenario: Refresh a signed-in board manually
- **WHEN** a signed-in user activates **Refresh** on a stock board
- **THEN** the board reloads its location stock and displays the latest cards
- **AND** the refresh control is disabled while the request is in progress

### Requirement: Persistent stock board header
Signed-in and read-only stock boards SHALL keep their header visible at the top while the board content scrolls. The header SHALL retain the location and its available controls.

#### Scenario: Scroll a stock board
- **WHEN** a user scrolls through a stock board's stock cards
- **THEN** the board header remains visible at the top
- **AND** the location and refresh or navigation controls remain available
