## MODIFIED Requirements

### Requirement: Read-only location board links
The system SHALL let a signed-in administrator create, view, and revoke read-only board links and configure their base URL in board management. Each link SHALL use a random token restricted to one configured IP address or network. Administrators SHALL be able to choose an expiration of up to 30 days or no expiration and to view an active link and QR code again. The system SHALL retain the link token for display. The system SHALL allow HTTP from private sources and require HTTPS for others.

#### Scenario: View a shared location board without a login
- **WHEN** a visitor presents an active share token over HTTPS from the configured network
- **THEN** the guest board displays the shared location's aggregate inventory and the configured sublocation scope
- **AND** the guest has no stock actions or access to private inventory APIs

#### Scenario: Reject requests outside the link's authorization
- **WHEN** the token is missing, expired, or revoked, or the source address is outside the link's network
- **THEN** the board API returns no inventory data
- **AND** forwarded source information is accepted only from explicitly configured proxy peers

#### Scenario: Create a permanent read-only link
- **WHEN** an administrator explicitly creates a link without an expiration
- **THEN** the link remains listed as active until revoked or its location is removed
- **AND** access still requires the share token, permitted transport, and a source address within the configured network

#### Scenario: Access a shared board over HTTP on a private network
- **WHEN** a visitor presents an active share token over HTTP from a private address within the allowed source network
- **THEN** the shared board returns the configured read-only inventory
- **AND** an HTTP request from a non-private address is rejected even if the token and configured network would otherwise allow it

#### Scenario: Scan a newly created board link
- **WHEN** an administrator creates a read-only board link
- **THEN** board management shows a QR code for the same URL offered for copying
- **AND** manually opening and scanning the link use the same authorization and revocation rules

#### Scenario: View an existing board link
- **WHEN** an administrator selects **View** for an active share in board management
- **THEN** board management displays its link and QR code again
- **AND** the same link continues to authorize the shared board until the share expires or is revoked

#### Scenario: Configure the board link base URL
- **WHEN** an administrator saves a base URL such as `https://itemized.example.com/itemized`
- **THEN** newly created and revisited share links use that base URL for their URL and QR code
- **AND** clearing the setting returns to URLs derived from the current access address

#### Scenario: Reject an invalid board link base URL
- **WHEN** an administrator submits a base URL without an absolute http or https origin
- **THEN** Board Management reports an error
- **AND** the previous base URL remains in effect
