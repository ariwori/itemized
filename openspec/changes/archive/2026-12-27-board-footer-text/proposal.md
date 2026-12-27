## Why

The fixed bottom date and time show when a stock board is current, but there is no way to label the board or add a short custom message. Board Management already holds board display settings, so the optional text belongs there and should work on both signed-in and read-only boards.

## What Changes

- Add an optional **Footer text** setting in Board Management, limited to 60 characters.
- Show the text before the date and time in the fixed bottom clock on signed-in and read-only boards.
- Let the footer text wrap inside the centered clock on narrow screens so it does not crowd the date and time or overflow.

## Capabilities

### Modified Capabilities

- `hierarchy-navigation`: Stock boards can show an administrator-defined footer text before the date and time.

## Impact

Updates the board settings API, board responses, Board Management form, shared board layout, tests, and guides. The setting uses the existing settings table; no migration is needed.
