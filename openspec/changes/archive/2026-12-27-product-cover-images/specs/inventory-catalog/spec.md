## ADDED Requirements

### Requirement: Optional product cover
The system SHALL let users choose one cover image per product regardless of category. The product form SHALL support uploading, replacing, and removing the cover. It SHALL allow a saved, non-sensitive product image to be copied to the cover.

#### Scenario: Save a new cover
- **WHEN** a user uploads a photo on the new product form and saves
- **THEN** the product stores the image reference and both Inventory layouts display its thumbnail beside the name
- **AND** the user can open the full image from product detail

#### Scenario: Replace or remove a cover
- **WHEN** a user replaces or removes a cover and saves
- **THEN** the product uses the new cover or has no cover
- **AND** images and their thumbnails with no remaining references are reclaimed

#### Scenario: Edit an existing product with an older client
- **WHEN** a product update omits the cover
- **THEN** the cover is preserved

### Requirement: Authenticated product cover media
The system SHALL generate a thumbnail with a longest edge of no more than 160 pixels at upload time and SHALL serve both sizes only to authenticated requests. The inventory list SHALL request only the thumbnail of each displayed cover. Staged uploads that remain unreferenced SHALL be eligible for existing orphan media cleanup.

#### Scenario: Keep sensitive photos out of covers
- **WHEN** the user attempts to use a sensitive photo field as a cover
- **THEN** the system rejects the source without publishing it as a cover
