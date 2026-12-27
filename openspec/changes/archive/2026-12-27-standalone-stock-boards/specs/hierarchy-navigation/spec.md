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
- **AND** the board refreshes and offers undo for quantity consumption

### Requirement: Stock board selection in board management
Board Management SHALL be restricted to administrators eligible to manage read-only links and SHALL only provide sharing controls. Signed-in users SHALL be able to open a location stock board from Locations independently of sharing permissions.

#### Scenario: Open an inventory board without a share
- **WHEN** a signed-in user selects the board link on a location
- **THEN** a new tab presents that location's stock board without the regular application navigation
- **AND** the user can return to Locations and use stock actions without loading the share listing

#### Scenario: Switch locations within a stock board
- **WHEN** a signed-in user selects another location on the board
- **THEN** the same tab displays only the selected location's stock with the previous sublocation preference
- **AND** the URL reflects the new location and controls for the previous location disappear
- **AND** read-only links have no location switcher

#### Scenario: Manage read-only links
- **WHEN** an eligible administrator opens Board Management
- **THEN** they can choose a location and scope, issue a link with a QR code, list active shares, and revoke them
- **AND** this page does not offer an editable board

## ADDED Requirements

### Requirement: Read-only board cover thumbnails
Read-only boards SHALL display available product cover thumbnails with an icon fallback and SHALL authorize each image request using the share token, lifetime, source, transport, and current stock scope.

#### Scenario: Recognize a shared product
- **WHEN** a visitor loads an authorized board with a covered product
- **THEN** its card can show the generated thumbnail without granting access to the original image, private product details, or inventory actions

#### Scenario: Deny a thumbnail outside the share
- **WHEN** the link is unavailable, the cover is sensitive, or no in-scope stock references that cover
- **THEN** the thumbnail endpoint returns no image

### Requirement: Shared board refresh
Visitors SHALL be able to refresh a shared board manually. The page SHALL also refresh 60 seconds after the previous request completes and avoid overlapping requests.

#### Scenario: Refresh between automatic updates
- **WHEN** a visitor presses Refresh
- **THEN** the current inventory remains visible while the page loads the latest stock for that same share
- **AND** the control is disabled during the request and the next automatic refresh waits 60 seconds

#### Scenario: Unavailable link
- **WHEN** a refresh is denied with HTTP 403
- **THEN** the page clears the cards and stops automatic requests
- **AND** the visitor can retry manually, while temporary network errors also allow automatic retries
