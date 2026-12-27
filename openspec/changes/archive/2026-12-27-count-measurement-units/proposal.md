## Why

Generic piece counts lose packaging information such as ten loose units, six bottles, or two boxes. Photo intake should be able to carry the printed count unit into a measurement.

## What Changes

- Offer common count units in product, variant, and item measurements.
- Fill supported package counts recognized by local OCR or AI vision.
- Preserve count units when computing unit prices and compare counts that use the same unit.

## Capabilities

### Modified Capabilities

- `inventory-catalog`: Count measurement units on products, variants, and items.
- `store-and-price-tracking`: Unit price comparison for specific count units.
- `barcode-scanning`: Count measurements derived from packaging photos.
