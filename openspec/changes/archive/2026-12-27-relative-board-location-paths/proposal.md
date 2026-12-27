## Why

A board already names its location in the header, so repeating the full path on every card adds noise, especially on narrow screens and with deep storage hierarchies.

## What Changes

- Display card location paths relative to the board location on signed-in and read-only boards.
- Show the board location's name for stock stored directly at that location.

## Capabilities

### Modified Capabilities

- `hierarchy-navigation`: Board card location labels omit the common base location.

## Impact

Updates board card rendering, board descriptions, and share-management copy. API responses keep full location paths. No backend or database changes.
