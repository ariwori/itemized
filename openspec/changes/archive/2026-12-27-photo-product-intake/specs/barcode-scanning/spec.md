## ADDED Requirements

### Requirement: Photo-assisted product intake
Scan Purchase SHALL allow users to select up to four packaging photos and optionally mark one as the product cover. The purchase SHALL use the existing barcode resolution workflow and save the selected cover with the purchase.

#### Scenario: Review recognition suggestions
- **WHEN** a user recognizes their photos using local OCR or selects AI vision
- **THEN** the user can edit the resulting suggestions before applying them
- **AND** the user can retry, switch recognition methods or continue manually

#### Scenario: Run recognition privately
- **WHEN** a user chooses local OCR
- **THEN** the browser runs recognition using resources served by itemized without submitting the photos
- **AND** AI vision sends photos to the configured model only after the user selects the AI action

#### Scenario: Apply an expiration date
- **WHEN** the packaging supplies an unambiguous expiration date, or a production date and shelf life
- **THEN** the form offers an expiration date for review
- **AND** saving the purchase stores only the resulting expiration date and optional shelf life
