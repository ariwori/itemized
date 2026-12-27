## ADDED Requirements

### Requirement: Stock board date, time, and manual refresh
Signed-in and read-only stock boards SHALL show the current local date and time in the header, updating at the next minute. Signed-in boards SHALL provide a manual refresh control that reloads current stock without clearing the cards while loading.

#### Scenario: Read the current date and time on a board
- **WHEN** a stock board is open
- **THEN** its header shows the current local date and time formatted for the active interface language
- **AND** the displayed time advances when the next minute begins

#### Scenario: Refresh a signed-in board manually
- **WHEN** a signed-in user activates **Refresh** on a stock board
- **THEN** the board reloads its location stock and displays the latest cards
- **AND** the refresh control is disabled while the request is in progress
