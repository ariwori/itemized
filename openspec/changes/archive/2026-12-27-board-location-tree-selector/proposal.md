## Why

The signed-in board location switcher and the Board Management location field used flat native selects in API order, so hierarchy and saved sibling ordering were not reflected. The project already has a searchable hierarchical location selector.

## What Changes

- Use the hierarchical selector for the signed-in board location switcher and the Board Management location field.
- Add a compact trigger mode for the board header.
- Keep sibling ordering by saved sort order and support drilling down or searching across the hierarchy.

## Capabilities

### Modified Capabilities

- `hierarchy-navigation`: Board location selection uses a saved-order hierarchy tree.

## Impact

Updates the shared hierarchy control, board header, Board Management form, tests, and guides. No API or database changes.
