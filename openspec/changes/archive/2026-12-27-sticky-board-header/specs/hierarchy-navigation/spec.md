## ADDED Requirements

### Requirement: Persistent stock board header
Signed-in and read-only stock boards SHALL keep their header visible at the top while the board content scrolls. The header SHALL retain the current date and time and its available controls.

#### Scenario: Scroll a stock board
- **WHEN** a user scrolls through a stock board's stock cards
- **THEN** the board header remains visible at the top
- **AND** the current date and time and refresh or navigation controls remain available
