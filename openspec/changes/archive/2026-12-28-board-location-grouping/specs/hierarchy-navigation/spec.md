## ADDED Requirements

### Requirement: Stock board sublocation grouping
Signed-in and read-only stock boards SHALL let users switch between a flat card grid and a view grouped by sublocation using the large header icon. The grouped view SHALL show each sublocation as a section ordered by its first card and preserve card order within each section. The choice SHALL persist on the device, with the flat grid as the default when no preference is stored.

#### Scenario: Toggle sublocation grouping
- **WHEN** a user activates the large header icon on a stock board
- **THEN** the board switches between the flat grid and grouping cards by sublocation
- **AND** the icon exposes the current pressed state

#### Scenario: Read grouped cards
- **WHEN** a stock board is grouped by sublocation
- **THEN** cards appear under sections for their sublocations
- **AND** sections follow the first occurrence order of the cards, with each section preserving the card order

#### Scenario: Remember the grouping choice
- **WHEN** a user reloads a stock board after toggling grouping
- **THEN** the board uses the saved choice
- **AND** a board with no saved choice uses the flat grid
