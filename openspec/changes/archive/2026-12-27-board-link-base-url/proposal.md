## Why

Read-only board links currently derive their address from the browser request. A household that reaches Itemized through more than one address (LAN HTTP, HTTPS, or a reverse proxy hostname) needs one stable base for share links and QR codes.

## What Changes

- Add a Board base URL setting in Board Management.
- Use it for newly created and revisited share links and QR codes.
- Fall back to the request-derived address when the setting is empty.

## Capabilities

### Modified Capabilities

- `hierarchy-navigation`: Board management can configure the base URL used for read-only share links.

## Impact

Updates the board sharing settings API, Board Management UI, guides, and tests. No database migration.
