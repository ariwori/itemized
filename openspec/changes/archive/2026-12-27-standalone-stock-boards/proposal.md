## Why

Inventory actions belong alongside each location. People using a tablet to check a fridge need a clear board without the application navigation, and guests should be able to recognize products by their photos.

## What Changes

- Open a standalone signed-in stock board in a new tab from each location. Keep existing board URLs, allow in-place location switching, and provide a return to Locations.
- Limit Board Management to administrator tools for read-only links and QR codes.
- Show full storage paths and subtle date hints in a single responsive card grid. Use the location name as the heading and load only authorized cover thumbnails for guests.
- Let visitors refresh read-only stock immediately between automatic updates.

## Capabilities

### Modified Capabilities

- `hierarchy-navigation` changes how people open and view stock boards.

## Impact

Updates web routes, location controls, board cards, shared-board API, tests, and guides. No database changes.
