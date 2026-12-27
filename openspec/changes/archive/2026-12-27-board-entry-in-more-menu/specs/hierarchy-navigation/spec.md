## MODIFIED Requirements

### Requirement: Stock board selection in board management
Board Management SHALL be restricted to administrators eligible to manage read-only links and SHALL only provide sharing controls. Signed-in users SHALL be able to open a location stock board from Locations independently of sharing permissions.

#### Scenario: Open an inventory board without a share
- **WHEN** a signed-in user opens a location's **More** menu and selects **Open Stock Board**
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
