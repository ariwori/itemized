## ADDED Requirements

### Requirement: Consume a quantity of a product

Inventory SHALL let a user select 1, 2, or 3 units or enter a custom quantity. The server SHALL consume the requested stock units in one transaction in earliest due date order. Undated stock SHALL be used last, with item creation time and ID breaking ties. Products with date tracking disabled SHALL use creation order.

#### Scenario: Consume part of a package
- **WHEN** ten individual eggs are in stock and the user consumes three
- **THEN** the three earliest-due eggs are consumed and seven remain in stock

#### Scenario: Insufficient stock
- **WHEN** the requested quantity exceeds available stock in the selected scope
- **THEN** the server reports the current available count and leaves all items unchanged

#### Scenario: Undo the entire operation
- **WHEN** the user undoes a quantity consumption
- **THEN** the entire batch is restored in one transaction
- **AND** if any member has changed consumption state or is missing, undo fails without restoring a subset
