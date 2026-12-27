## Why

Signed-in stock boards only offer undo for quantity consumption, so opening an item cannot be reversed from the same card. The board also keeps its undo notice open until it is manually dismissed, unlike the inventory list.

## What Changes

- Offer undo for opening an item on the signed-in stock board, restoring the previous open and due dates.
- Dismiss the undo notice after eight seconds and keep only the latest action's undo entry.

## Capabilities

### Modified Capabilities

- `hierarchy-navigation`: The stock board's undo behavior for opening and consuming items matches the inventory list.

## Impact

Updates the board React component, its tests, and the location guide. No API or database changes.
