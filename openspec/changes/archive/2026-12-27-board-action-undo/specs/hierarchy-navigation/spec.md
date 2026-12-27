## MODIFIED Requirements

### Requirement: Location stock board
The location list and location detail page SHALL offer a standalone board whose cards group unconsumed items by product and actual storage location. Cards SHALL show the available quantity, the cover thumbnail when present, and the nearest tracked due date when present. The board SHALL use one grid ordered by nearest due date, showing overdue and due-within-seven-days hints alongside dates without separate lanes.

#### Scenario: View stock in a refrigerator and its drawers
- **WHEN** a user opens the stock board for a location with sublocations
- **THEN** the board includes that location and its descendants by default
- **AND** a user can restrict the board to the selected location
- **AND** stock in different storage locations appears on separate cards
- **AND** signed-in and read-only cards show the full location path, wrapping long names without truncation
- **AND** both headers use the location name as the title without a separate board label

#### Scenario: Act on one storage location
- **WHEN** a user opens an item or confirms a quantity to consume from a board card
- **THEN** the action applies only to eligible items of that product at the location on the card, using the existing earliest-due selection rules
- **AND** the board refreshes and offers undo for both opening an item and quantity consumption

## ADDED Requirements

### Requirement: Stock board action undo
Signed-in stock boards SHALL offer undo for their most recent opening or consumption action and SHALL dismiss the undo notice after eight seconds.

#### Scenario: Undo the latest board action
- **WHEN** a signed-in user opens an item or consumes stock from a card
- **THEN** a notice offers to undo that operation, and undoing an opening restores the previous open and due dates
- **AND** the notice dismisses after eight seconds or when a newer action replaces it
