## MODIFIED Requirements

### Requirement: Quick inline actions with undo toast on list views
With `quick_actions_enabled`, inventory mobile cards and the desktop action column SHALL show inline Open and Consume actions; Shopping lists SHALL show Add to Cart. Open opens the next-due unopened item. Consume opens one quantity dialog for 1, 2, 3, or a custom quantity, records the used disposition, and replaces any separate quantity button. Successful stock actions SHALL offer an eight-second Undo notice.

#### Scenario: Quick consuming a product from mobile card or desktop row
- **WHEN** a user with `quick_actions_enabled: true` clicks `Consume` on an in-stock product in an inventory list
- **THEN** the browser remains on the inventory list and opens a quantity dialog defaulting to 1, with 1, 2, 3, and custom quantity choices
- **AND** confirming calls `POST /api/products/{id}/consume-quantity` with the chosen quantity, refreshes the product list and sidebar counts, and displays an 8-second toast naming the consumed product with an `Undo` button
- **AND** the row provides no separate quantity button

#### Scenario: Undoing a quick consume restores the item
- **WHEN** a user clicks `Undo` on the row consume toast
- **THEN** the application calls `POST /api/items/consumption-batches/{batchId}/undo`, refreshes the product list and sidebar counts, and dismisses the toast

#### Scenario: Quick opening an unopened product from mobile card or desktop row
- **WHEN** a user with `quick_actions_enabled: true` clicks `Open` on a product with `unopened_count > 0` in an inventory list (whether or not `default_due_days_on_open` is set)
- **THEN** the browser remains on the inventory list (does not navigate to `/products/:id`), calls `POST /api/products/{id}/open-next`, refreshes the product list and sidebar counts, and displays an 8-second toast naming the opened product (and location when present) with an `Undo` button

#### Scenario: Undoing a quick open restores opened_on_date and due_on_date
- **WHEN** a user clicks `Undo` on the quick-open toast after opening an item whose previous state had `opened_on_date: null` and `due_on_date: "2026-12-30"`
- **THEN** the application calls `PATCH /api/items/{id}` with `{"opened_on_date": null, "due_on_date": "2026-12-30"}`, refreshes the product list and sidebar counts, and dismisses the toast

#### Scenario: Quick open handles returned PDF print URLs and print warnings
- **WHEN** `POST /api/products/{id}/open-next` returns non-empty `pdf_urls` and/or `print_warnings`
- **THEN** the UI opens each returned PDF URL for printing and displays any `print_warnings` in a dismissible error toast without dismissing the Undo toast

#### Scenario: Open is hidden when all in-stock units are already opened
- **WHEN** a product in an inventory list has `in_stock_count > 0` and `unopened_count === 0`
- **THEN** no `Open` button is rendered for that product while `Consume` remains visible and right-aligned on desktop rows

#### Scenario: Mobile card quick actions stay right-aligned when the footer wraps
- **WHEN** a mobile product card's footer badges and quick-action buttons (`Open` and `Consume`, or `Consume` alone) wrap onto a second line on a narrow viewport
- **THEN** the quick-action button group remains right-aligned to the card's trailing edge rather than snapping to the left edge

#### Scenario: Out-of-stock products do not show quick consume
- **WHEN** a product in an inventory list (such as `All Items`) has `in_stock_count === 0`
- **THEN** neither an `Open` nor a `Consume` button is rendered for that product

#### Scenario: Quick marking an item bought from the Shopping List
- **WHEN** a user clicks **`Add to Cart`** on an item in `/shopping` (`List` tab)
- **THEN** the browser remains on `/shopping`, adds the needed quantity to `In Cart` (`details_confirmed = false`), updates cart progress/counts, and crosses off fully staged items on the `List` tab while decrementing the remaining `List` to-buy count and updating `In Cart` counts

#### Scenario: Disabling quick actions hides quick-consume buttons and column
- **WHEN** the signed-in user has `quick_actions_enabled: false`
- **THEN** inline `Open` and `Consume` buttons are hidden across mobile product cards and the trailing action column is omitted from the desktop inventory table, while both actions remain accessible via selection checkboxes and the bulk action bar

### Requirement: Bulk Mark Spoiled action on inventory lists
Inventory list views SHALL provide **Mark Spoiled** inside the `ProductsBulkBar` `More` overflow menu when at least one selected product has `in_stock_count > 0`, consuming each selected product's next-due item with `{"reason": "spoiled"}` and showing the standard `Undo` toast.

#### Scenario: Marking selected inventory products spoiled from the bulk More menu
- **WHEN** a user selects one or more in-stock products on an inventory list (such as `Overdue`), opens the `More` menu on the bulk action bar (or mobile bottom dock sheet), and selects **Mark Spoiled**
- **THEN** the UI calls `POST /api/products/{id}/consume-next` with `{"reason": "spoiled"}` for each selected in-stock product, refreshes the list and sidebar counts, and displays a toast with `Undo`

#### Scenario: Mark Spoiled is hidden in bulk More menu when no selected products are in stock
- **WHEN** a user selects only out-of-stock products (`in_stock_count === 0`) on `All Items` and opens `More`
- **THEN** **Mark Spoiled** is not rendered in the `More` menu
