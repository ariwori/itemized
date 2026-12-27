# hierarchy-navigation Specification

## Purpose

Defines how hierarchical categories and locations are displayed, filtered, searched, and selected across the sidebar navigation, taxonomy management lists, and form/workflow dropdowns.

## Requirements

### Requirement: Indented hierarchy rendering in sidebar and taxonomy lists
The web application SHALL render nested categories and locations in the left navigation sidebar and taxonomy management lists in parent-before-children tree order, displaying each node's short `name` indented according to its tree depth rather than concatenated `"Parent > Child > Grandchild"` paths.

#### Scenario: Nested locations display with visual indentation
- **WHEN** `Kitchen` contains child `Fridge` which contains grandchild `Top Shelf`
- **THEN** the sidebar Locations list renders `Kitchen` at depth 0, `Fridge` indented beneath it at depth 1, and `Top Shelf` further indented at depth 2 using only each node's short name

### Requirement: Toggle-to-clear active sidebar taxonomy filter
Clicking an already-selected category or location in the left navigation sidebar SHALL unselect it and remove the corresponding `category_id` or `location_id` filter while preserving the active inventory status view.

#### Scenario: Clicking a selected location clears the filter
- **WHEN** the user is viewing `In Stock` filtered by `Fridge` and clicks `Fridge` again in the sidebar
- **THEN** the `location_id` filter is removed and the view returns to all `In Stock` products

#### Scenario: Clicking a selected category clears the filter
- **WHEN** the user is viewing `Shopping List` filtered by `Dairy` and clicks `Dairy` again in the sidebar
- **THEN** the `category_id` filter is removed and the view returns to all `Shopping List` products

### Requirement: Hierarchical drill-down dropdown
All category and location dropdown selectors across product forms, bulk item actions, scanner workflows, and taxonomy parent pickers SHALL use a hierarchical drill-down selector that opens to top-level nodes, selects leaf nodes on click, and drills into parent nodes on click.

#### Scenario: Selecting a leaf node from top level
- **WHEN** the user opens a location dropdown and clicks a top-level location with no children
- **THEN** that location is selected immediately and the dropdown closes

#### Scenario: Drilling into a parent node and selecting it or a child
- **WHEN** the user clicks a node that has children
- **THEN** the dropdown drills into that node, showing an icon-only back arrow button (without the visible word "Back", with an accessible `aria-label`), a top `Select "<Node Name>"` action to select that parent node itself, and a grouped list below showing its direct children
- **AND** clicking `Select "<Node Name>"` selects the parent node and closes the dropdown
- **AND** clicking a child with children drills deeper, while clicking a leaf child selects it and closes the dropdown

### Requirement: Cross-hierarchy search at all drill levels
The hierarchical drill-down dropdown SHALL display a search input at the top of the panel at both the root level and every drilled-in level. Entering a search term SHALL search across all nodes in the entire hierarchy regardless of the current drill level, render matching nodes as full `"Parent > Child > Grandchild"` paths, and select the clicked match immediately.

#### Scenario: Searching while drilled into a branch finds matches across all hierarchies
- **WHEN** the user has drilled into `Kitchen` and types `"shelf"` into the dropdown search bar
- **THEN** the dropdown displays all matching nodes across the entire hierarchy (including nodes outside `Kitchen`) formatted as `"Parent > Child > Grandchild"` (e.g., `Garage > Rack > Top Shelf`)
- **AND** clicking any search result selects that node, clears the search, and closes the dropdown

#### Scenario: Clearing search restores the current drill level
- **WHEN** the user clears the search input
- **THEN** the dropdown returns to showing the current drill-down level's options

### Requirement: Optional inline node creation in hierarchical drill-down selector
When enabled by its host form or workflow, the hierarchical drill-down selector SHALL offer `+ Create "<name>"` when a typed name does not match a sibling under the current parent (case-insensitively). When freezer creation is enabled, it SHALL also offer `+ Create Freezer "<name>"` with the snowflake icon placed immediately after `Freezer` so both `Create` labels align horizontally, instead of a freezer checkbox. Activating either action SHALL create the node (`is_freezer: false` or `true`), refresh the hierarchy, select it, and close the dropdown.

#### Scenario: Creating a new category inline from an empty or non-matching picker
- **WHEN** a user opens an inline-create-enabled category selector, types `"Spices"` (which does not exist at the current level), and activates `+ Create "Spices"`
- **THEN** the selector invokes the create callback with name `"Spices"` and the current drill-down `parent_id` (`null` at root), selects the newly created category, clears the search input, and closes the dropdown
- **AND** no freezer create button is shown

#### Scenario: Creating a nested location inline while drilled into a parent
- **WHEN** a user drills into `Kitchen` inside an inline-create-enabled location selector, types `"Spice Rack"`, and activates `+ Create "Spice Rack"`
- **THEN** the selector creates `"Spice Rack"` with `parent_id` set to `Kitchen`'s ID and `is_freezer: false`, selects `"Kitchen > Spice Rack"`, and closes the dropdown

#### Scenario: Creating a freezer location inline
- **WHEN** a user opens an inline-create-enabled location selector, types `"Deep Freeze"`, and activates `+ Create Freezer "Deep Freeze"`
- **THEN** the freezer create button renders the leading `+` icon followed by `Create Freezer`, the snowflake icon, and `"Deep Freeze"` (so `Create` aligns horizontally with the `+ Create "Deep Freeze"` button above it)
- **AND** the selector creates `"Deep Freeze"` with `is_freezer: true` and selects it immediately
- **AND** no separate `Freezer` checkbox is rendered in the dropdown footer

#### Scenario: Inline creation failure keeps dropdown open and shows error
- **WHEN** inline node creation fails with an API error
- **THEN** the dropdown remains open, displays the error message inline, and preserves the user's typed name so they can retry or edit

#### Scenario: Selectors without inline creation enabled remain unchanged
- **WHEN** a user opens a hierarchical drill-down selector that does not enable inline creation (such as a parent picker while editing a category or location)
- **THEN** no `+ Create` action is rendered when search yields no matches

### Requirement: Persistent sibling sorting of locations and categories
The taxonomy management lists SHALL support pointer and touch drag handles and keyboard arrow-key reordering of nodes within the same parent. Moving a node SHALL carry its descendants without changing any parent relationships. Ordering SHALL be saved atomically for the entire sibling group and reflected in hierarchy navigation and dropdowns. Unranked siblings SHALL follow manually ranked siblings in name order.

#### Scenario: Reordering a subtree
- **WHEN** the user drags a root category or location above another root node
- **THEN** the node and its descendants appear together in their new order
- **AND** the new sibling order persists on refresh and is used by sidebar navigation and hierarchical selectors

#### Scenario: Reordering children
- **WHEN** the user drags a row or uses the up/down arrow keys on its focused drag handle
- **THEN** only siblings under the same parent are reordered

#### Scenario: Filters or concurrent modifications
- **WHEN** a taxonomy list is filtered
- **THEN** reorder handles are disabled until the filter is cleared
- **AND** a save whose sibling set no longer matches the database is rejected without partial updates; the list restores/refetches its order and reports the failure

### Requirement: Location stock board
The location list and location detail page SHALL offer a standalone board whose cards group unconsumed items by product and actual storage location. Cards SHALL show the available quantity, the cover thumbnail when present, and the nearest tracked due date when present. The board SHALL use one grid ordered by nearest due date, showing overdue and due-within-seven-days hints alongside dates without separate lanes.

#### Scenario: View stock in a refrigerator and its drawers
- **WHEN** a user opens the stock board for a location with sublocations
- **THEN** the board includes that location and its descendants by default
- **AND** a user can restrict the board to the selected location
- **AND** stock in different storage locations appears on separate cards
- **AND** signed-in and read-only cards show the location path relative to the board location, wrapping long names without truncation
- **AND** stock directly at the board location shows that location's name
- **AND** both headers use the location name as the title without a separate board label

#### Scenario: Act on one storage location
- **WHEN** a user opens an item or confirms a quantity to consume from a board card
- **THEN** the action applies only to eligible items of that product at the location on the card, using the existing earliest-due selection rules
- **AND** the board refreshes and offers undo for both opening an item and quantity consumption

### Requirement: Read-only location board links
The system SHALL let a signed-in administrator create, view, and revoke read-only board links and configure their base URL in board management. Each link SHALL use a random token restricted to one configured IP address or network. Administrators SHALL be able to choose an expiration of up to 30 days or no expiration and to view an active link and QR code again. The system SHALL retain the link token for display. The system SHALL allow HTTP from private sources and require HTTPS for others.

#### Scenario: View a shared location board without a login
- **WHEN** a visitor presents an active share token over HTTPS from the configured network
- **THEN** the guest board displays the shared location's aggregate inventory and the configured sublocation scope
- **AND** the guest has no stock actions or access to private inventory APIs

#### Scenario: Reject requests outside the link's authorization
- **WHEN** the token is missing, expired, or revoked, or the source address is outside the link's network
- **THEN** the board API returns no inventory data
- **AND** forwarded source information is accepted only from explicitly configured proxy peers

#### Scenario: Create a permanent read-only link
- **WHEN** an administrator explicitly creates a link without an expiration
- **THEN** the link remains listed as active until revoked or its location is removed
- **AND** access still requires the share token, permitted transport, and a source address within the configured network

#### Scenario: Access a shared board over HTTP on a private network
- **WHEN** a visitor presents an active share token over HTTP from a private address within the allowed source network
- **THEN** the shared board returns the configured read-only inventory
- **AND** an HTTP request from a non-private address is rejected even if the token and configured network would otherwise allow it

#### Scenario: Scan a newly created board link
- **WHEN** an administrator creates a read-only board link
- **THEN** board management shows a QR code for the same URL offered for copying
- **AND** manually opening and scanning the link use the same authorization and revocation rules

#### Scenario: View an existing board link
- **WHEN** an administrator selects **View** for an active share in board management
- **THEN** board management displays its link and QR code again
- **AND** the same link continues to authorize the shared board until the share expires or is revoked

#### Scenario: Configure the board link base URL
- **WHEN** an administrator saves a base URL such as `https://itemized.example.com/itemized`
- **THEN** newly created and revisited share links use that base URL for their URL and QR code
- **AND** clearing the setting returns to URLs derived from the current access address

#### Scenario: Reject an invalid board link base URL
- **WHEN** an administrator submits a base URL without an absolute http or https origin
- **THEN** Board Management reports an error
- **AND** the previous base URL remains in effect

### Requirement: Stock board selection in board management
Board Management SHALL be restricted to administrators eligible to manage read-only links and SHALL only provide sharing controls. Signed-in users SHALL be able to open a location stock board from Locations independently of sharing permissions.

#### Scenario: Open an inventory board without a share
- **WHEN** a signed-in user opens a location's **More** menu and selects **Open Stock Board**
- **THEN** a new tab presents that location's stock board without the regular application navigation
- **AND** the user can return to Locations and use stock actions without loading the share listing

#### Scenario: Switch locations within a stock board
- **WHEN** a signed-in user selects another location on the board
- **THEN** the same tab displays only the selected location's stock with the previous sublocation preference
- **AND** the URL reflects the new location and controls for the previous location disappear
- **AND** read-only links have no location switcher

#### Scenario: Manage read-only links
- **WHEN** an eligible administrator opens Board Management
- **THEN** they can choose a location and scope, issue a link with a QR code, list active shares, and revoke them
- **AND** this page does not offer an editable board

### Requirement: Read-only board cover thumbnails
Read-only boards SHALL display available product cover thumbnails with an icon fallback and SHALL authorize each image request using the share token, lifetime, source, transport, and current stock scope.

#### Scenario: Recognize a shared product
- **WHEN** a visitor loads an authorized board with a covered product
- **THEN** its card can show the generated thumbnail without granting access to the original image, private product details, or inventory actions

#### Scenario: Deny a thumbnail outside the share
- **WHEN** the link is unavailable, the cover is sensitive, or no in-scope stock references that cover
- **THEN** the thumbnail endpoint returns no image

### Requirement: Shared board refresh
Visitors SHALL be able to refresh a shared board manually. The page SHALL also refresh 60 seconds after the previous request completes and avoid overlapping requests.

#### Scenario: Refresh between automatic updates
- **WHEN** a visitor presses Refresh
- **THEN** the current inventory remains visible while the page loads the latest stock for that same share
- **AND** the control is disabled during the request and the next automatic refresh waits 60 seconds

#### Scenario: Unavailable link
- **WHEN** a refresh is denied with HTTP 403
- **THEN** the page clears the cards and stops automatic requests
- **AND** the visitor can retry manually, while temporary network errors also allow automatic retries

### Requirement: Stock board action undo
Signed-in stock boards SHALL offer undo for their most recent opening or consumption action and SHALL dismiss the undo notice after eight seconds.

#### Scenario: Undo the latest board action
- **WHEN** a signed-in user opens an item or consumes stock from a card
- **THEN** a notice offers to undo that operation, and undoing an opening restores the previous open and due dates
- **AND** the notice dismisses after eight seconds or when a newer action replaces it

### Requirement: Stock board date, time, and manual refresh
Signed-in and read-only stock boards SHALL show the current local date and time in a fixed, centered footer at the bottom of the board, updating at the next minute. Signed-in boards SHALL provide a manual refresh control that reloads current stock without clearing the cards while loading.

#### Scenario: Read the current date and time on a board
- **WHEN** a stock board is open
- **THEN** its footer shows the current local date and time formatted for the active interface language
- **AND** the footer remains fixed at the bottom center while the content scrolls
- **AND** the displayed time advances when the next minute begins

#### Scenario: Refresh a signed-in board manually
- **WHEN** a signed-in user activates **Refresh** on a stock board
- **THEN** the board reloads its location stock and displays the latest cards
- **AND** the refresh control is disabled while the request is in progress

### Requirement: Persistent stock board header
Signed-in and read-only stock boards SHALL keep their header visible at the top while the board content scrolls. The header SHALL retain the location and its available controls.

#### Scenario: Scroll a stock board
- **WHEN** a user scrolls through a stock board's stock cards
- **THEN** the board header remains visible at the top
- **AND** the location and refresh or navigation controls remain available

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

### Requirement: Stock board footer text
Signed-in and read-only stock boards SHALL show an optional administrator-defined footer text before the current date and time in the fixed bottom clock. Administrators SHALL be able to set, edit, or clear this text in Board Management, with a maximum of 60 characters. The text SHALL wrap within the clock on narrow screens without causing horizontal overflow.

#### Scenario: Display configured footer text
- **WHEN** an administrator has saved a footer text
- **THEN** signed-in and read-only stock boards show it before the date and time
- **AND** the footer text is whitespace-normalized

#### Scenario: Clear footer text
- **WHEN** an administrator saves an empty footer text
- **THEN** stock boards show only the date and time

#### Scenario: Read a long footer text on a phone
- **WHEN** a stock board loads a footer text that does not fit on one line at a narrow viewport
- **THEN** the text wraps inside the centered bottom clock
- **AND** the date and time remain visible and the board does not scroll horizontally

### Requirement: Stock board sublocation grouping
Signed-in and read-only stock boards SHALL let users switch between a flat card grid and a view grouped by sublocation using the large header icon. The grouped view SHALL show each sublocation as a section ordered by its first card and preserve card order within each section. The choice SHALL persist on the device, with the flat grid as the default when no preference is stored.

#### Scenario: Toggle sublocation grouping
- **WHEN** a user activates the large header icon on a stock board
- **THEN** the board switches between the flat grid and grouping cards by sublocation
- **AND** the icon exposes the current pressed state

#### Scenario: Read grouped cards
- **WHEN** a stock board is grouped by sublocation
- **THEN** cards appear under sections for their sublocations
- **AND** sections follow the first occurrence order of the cards, with each section preserving the card order

#### Scenario: Remember the grouping choice
- **WHEN** a user reloads a stock board after toggling grouping
- **THEN** the board uses the saved choice
- **AND** a board with no saved choice uses the flat grid
