## Why

Board links are currently shown only when they are created, so administrators cannot retrieve the link or QR code later. Board management should let them view any active share again.

## What Changes

- Store board share tokens and return the link and QR code for an existing active share.
- Show a **View** action for each active link in board management.
- Regenerate existing share tokens during migration; previously copied links stop working.

## Capabilities

### Modified Capabilities

- `hierarchy-navigation`: Active board links can be viewed again from board management.

## Impact

Updates the board share table, board share API, board management UI, documentation, and tests. Existing board links are replaced during upgrade.
