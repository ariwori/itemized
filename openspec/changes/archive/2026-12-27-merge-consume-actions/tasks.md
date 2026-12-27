## 1. Single consume action

- [x] 1.1 Replace the row Consume and quantity buttons with one Consume action that opens the quantity dialog.
- [x] 1.2 Update tests for the dialog default, batch undo, and hidden quick actions.
- [x] 1.3 Update the inventory guide in each supported language.
- [x] 1.4 Add a changelog fragment.

## 2. Verification

- [x] 2.1 Run the inventory page tests.
- [x] 2.2 Run `go test ./...`, `go vet ./...`, `gopls check` on modified Go files, `make docs-build`, `make docs-check`, `make build`, and `make release-check`.
