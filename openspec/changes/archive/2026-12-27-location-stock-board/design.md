## Context

Location detail already has a direct stock list. Inventory supports opening the next item and consuming a quantity of a product.

## Decisions

- Keep the list as the default and give the board its own URL query parameters.
- Aggregate unconsumed items by product and actual storage location. Include descendants by default, and group cards by their earliest tracked due date.
- Extend the existing opening and quantity consumption endpoints with an optional exact location constraint. Reuse quantity presets and batch undo.
- Allow signed-in administrators to create and revoke expiring links bound to a location, a sublocation preference, and an IP address or CIDR. Persist only the token hash.
- Use a standalone guest page and a separate read-only endpoint with no authenticated-session fallback. Use HTTPS and compare the source address to the link's network. Trust forwarding data only from explicitly configured proxy peers.
