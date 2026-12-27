## ADDED Requirements

### Requirement: Recognized package count measurements

Photo intake SHALL offer a supported package count as a product measurement when local OCR or AI vision yields an unambiguous value and unit. The user SHALL be able to review the measurement before applying it.

#### Scenario: Apply a printed count in bottles

- **WHEN** a packaging photo yields a measurement of twelve bottles
- **THEN** applying the suggestion to a new product fills a measurement of twelve bottles
- **AND** barcode-based stock quantities continue to be controlled by the barcode and the purchase form
