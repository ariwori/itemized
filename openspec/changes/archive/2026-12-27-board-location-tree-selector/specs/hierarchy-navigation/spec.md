## ADDED Requirements

### Requirement: Ordered board location selectors
Signed-in stock board headers and the Board Management location field SHALL use a searchable hierarchical location selector whose siblings are ordered by saved sort order. The selector SHALL show top-level locations first and let users drill into child locations or search across the hierarchy.

#### Scenario: Switch board locations in saved order
- **WHEN** a signed-in user opens the board location selector
- **THEN** top-level locations appear in saved sibling order
- **AND** opening a parent shows its children in saved sibling order
- **AND** searching finds locations across all hierarchy levels

#### Scenario: Choose a Board Management location
- **WHEN** an administrator opens the location field for a new read-only link
- **THEN** the same hierarchical selector is used
