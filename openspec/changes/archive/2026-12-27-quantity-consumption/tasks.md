## Implementation

- [x] Record quantity consumption and undo in atomic transactions.
- [x] Add Inventory and scanner quantity controls with variant scoping.
- [x] Document individual stock units and barcode packaging quantities.
- [x] Add a changelog fragment with the migration note and validate it with `make release-check`.

## Verification

- [x] Run `go test ./...`, `go vet ./...`, `gopls check`, `make docs-build`, `make docs-check`, `make build`, and `make check`.
