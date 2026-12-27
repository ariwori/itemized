## Why

Stock boards with nested locations show a single due-date-ordered card grid. Users may want to see stock grouped by sublocation, or keep the flat grid, depending on how the board is being used.

## What Changes

- Add a persisted sublocation-grouping preference to stock boards.
- Use the large header icon as the toggle button.
- Render grouped cards in sections, ordered by the first card for each sublocation, while preserving card order within sections.

## Capabilities

### Modified Capabilities

- `hierarchy-navigation`: Stock boards can group cards by sublocation and switch back to the flat grid.

## Impact

Updates the shared board layout, board card rendering, tests, locales, and guides. No API or database changes.
