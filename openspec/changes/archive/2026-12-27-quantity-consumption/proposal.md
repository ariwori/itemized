## Why

Households buy packages of several units and often use only some at a time. Recording that use should take one quantity and one confirmation.

## What Changes

- Add quantity choices for a product in Inventory and in Scan → Consume.
- Use the existing purchase barcode quantities to count individual units.
- Consume the earliest-due units in one transaction and offer a single undo for the batch.

## Capabilities

### Modified Capabilities

- `inventory-catalog`: Quantity consumption, stock conflicts, and whole-batch undo.
- `barcode-scanning`: Variant-scoped quantity consumption after a barcode scan.
