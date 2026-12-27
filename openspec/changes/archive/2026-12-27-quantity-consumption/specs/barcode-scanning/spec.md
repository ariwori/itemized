## ADDED Requirements

### Requirement: Consume a quantity from a scanned product

Scan Consume SHALL provide a quantity action when a product or barcode resolves to in-stock items. When scanning a variant barcode, only that variant SHALL be eligible. Product identification without a variant MAY consume across the product's variants.

#### Scenario: Packaging barcodes map to stock units
- **WHEN** a box barcode is configured for 10 units and a case barcode is configured for 60 units
- **THEN** purchase suggests 10 or 60 stock units respectively
- **AND** entering 3 in Scan Consume consumes three stock units from the selected scope
