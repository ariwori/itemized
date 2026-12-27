## Why

The current date and time sit under the location title, using header space that could stay focused on the location and controls. A fixed bottom-centered clock remains visible on long boards without crowding the header.

## What Changes

- Move the date and time pill to a fixed, centered footer at the bottom of the board.
- Reserve bottom content space and place board toasts above the clock.

## Capabilities

### Modified Capabilities

- `hierarchy-navigation`: Stock board date and time move to a fixed bottom-centered footer; the header keeps the location and controls.

## Impact

Updates the shared board layout, board toast offset, tests, and guides. No API or database changes.
