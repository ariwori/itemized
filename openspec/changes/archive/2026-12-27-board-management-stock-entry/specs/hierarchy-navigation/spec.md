## ADDED Requirements

### Requirement: Stock board selection in board management
Board Management SHALL let signed-in users select a location and open its stock board independently of read-only link creation. It SHALL preserve the user's sublocation selection when opening the board.

#### Scenario: Open an inventory board without a share
- **WHEN** a signed-in user selects a location in Board Management
- **THEN** they can open its stock board and use its stock actions
- **AND** a user without share management permission can open the board without loading the share listing
