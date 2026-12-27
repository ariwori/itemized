## ADDED Requirements

### Requirement: Location stock board
The location detail page SHALL offer a board view whose cards group unconsumed items by product and actual storage location. Cards SHALL show the available quantity, the cover thumbnail when present, and the nearest tracked due date when present. The board SHALL group cards as expired, due within seven days, or other in-stock products.

#### Scenario: View stock in a refrigerator and its drawers
- **WHEN** a user opens the stock board for a location with sublocations
- **THEN** the board includes that location and its descendants by default
- **AND** a user can restrict the board to the selected location
- **AND** stock in different storage locations appears on separate cards

#### Scenario: Act on one storage location
- **WHEN** a user opens an item or confirms a quantity to consume from a board card
- **THEN** the action applies only to eligible items of that product at the location on the card, using the existing earliest-due selection rules
- **AND** the board refreshes and offers undo for quantity consumption

### Requirement: Read-only location board links
The system SHALL let a signed-in administrator create and revoke a read-only board link in board management. Each link SHALL require a random token, expire within 30 days, and restrict access to one configured IP address or network. The system SHALL store only a hash of the link token.

#### Scenario: View a shared location board without a login
- **WHEN** a visitor presents an active share token over HTTPS from the configured network
- **THEN** the guest board displays the shared location's aggregate inventory and the configured sublocation scope
- **AND** the guest has no stock actions or access to private inventory APIs

#### Scenario: Reject requests outside the link's authorization
- **WHEN** the token is missing, expired, or revoked, or the source address is outside the link's network
- **THEN** the board API returns no inventory data
- **AND** forwarded source information is accepted only from explicitly configured proxy peers
