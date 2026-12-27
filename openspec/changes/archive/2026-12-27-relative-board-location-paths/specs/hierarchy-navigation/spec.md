## MODIFIED Requirements

### Requirement: Location stock board
The location list and location detail page SHALL offer a standalone board whose cards group unconsumed items by product and actual storage location. Cards SHALL show the available quantity, the cover thumbnail when present, and the nearest tracked due date when present. The board SHALL use one grid ordered by nearest due date, showing overdue and due-within-seven-days hints alongside dates without separate lanes.

#### Scenario: View stock in a refrigerator and its drawers
- **WHEN** a user opens the stock board for a location with sublocations
- **THEN** the board includes that location and its descendants by default
- **AND** a user can restrict the board to the selected location
- **AND** stock in different storage locations appears on separate cards
- **AND** signed-in and read-only cards show the location path relative to the board location, wrapping long names without truncation
- **AND** stock directly at the board location shows that location's name
- **AND** both headers use the location name as the title without a separate board label

#### Scenario: Act on one storage location
- **WHEN** a user opens an item or confirms a quantity to consume from a board card
- **THEN** the action applies only to eligible items of that product at the location on the card, using the existing earliest-due selection rules
- **AND** the board refreshes and offers undo for both opening an item and quantity consumption
