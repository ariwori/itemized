## Why

Inventory rows expose two consumption controls: **Consume** removes one item immediately, while a separate quantity button opens quantity selection. People must choose between two actions for the same task, and it is easy to consume an item by mistake. Stock boards already use one Consume action that opens quantity selection.

## What Changes

- Merge the row **Consume** and quantity buttons into one **Consume** action that opens the existing quantity dialog, defaulting to one unit.
- Remove the separate quantity button and the immediate one-unit row action from the inventory list.

## Capabilities

### Modified Capabilities

- `web-ui`: Inventory row consumption uses one action and the existing quantity workflow.

## Impact

Updates the inventory page, its tests, and the inventory guide. No API or database changes.
