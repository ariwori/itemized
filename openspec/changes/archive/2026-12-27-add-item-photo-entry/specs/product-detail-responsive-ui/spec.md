## ADDED Requirements

### Requirement: Review packaging photos when adding stock

Add Item SHALL offer local OCR and optional AI vision for packaging photos. The user SHALL be able to review recognized flavor, package measurement, and date information before applying it to the item form.

#### Scenario: Preselect a confirmed variant

- **WHEN** the recognized flavor and package size uniquely match a saved variant of the current product
- **THEN** the photo review preselects that variant and allows the user to change the choice
- **AND** applying the review fills the main form without submitting the purchase

#### Scenario: Ambiguous variants remain for manual selection

- **WHEN** recognition gives incomplete or conflicting information, or several variants match the same evidence
- **THEN** the photo review does not preselect a variant and offers manual selection
- **AND** missing results leave the current item form values intact

#### Scenario: Apply the confirmed batch details

- **WHEN** a user applies photo suggestions
- **THEN** the form can use the confirmed expiration date and shelf life, and accepts a recognized measurement for products with per-item measurements enabled
- **AND** saving the item uses the existing purchase workflow
