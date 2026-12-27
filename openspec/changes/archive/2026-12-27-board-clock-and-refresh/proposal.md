## Why

Signed-in stock boards refresh periodically but have no manual refresh control. Stock boards also show item dates but not the current date and time, which is useful on a wall or tablet display.

## What Changes

- Show the current local date and time in the shared board header on both signed-in and read-only boards.
- Add a manual refresh button to signed-in stock boards, matching the read-only board control.

## Capabilities

### Modified Capabilities

- `hierarchy-navigation`: Stock boards show the current date and time, and signed-in boards can be refreshed manually.

## Impact

Updates the shared board layout, the signed-in board page, tests, and guides. No API or database changes.
