## Why

A refrigerator or wall-mounted inventory display needs a link that can stay in use without scheduled renewal. Some local installations serve their private network over HTTP.

## What Changes

- Let an administrator explicitly choose a read-only board link with no expiration date.
- Allow HTTP for read-only board links when the verified source is a private IP address.
- Show a QR code for a newly generated board link.

## Capabilities

### Modified Capabilities

- `hierarchy-navigation`: Allow read-only board links without a scheduled expiration.

## Impact

Board management, the board share API, and location guides.
