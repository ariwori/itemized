## 1. Media and catalog

- [x] 1.1 Persist optional cover references and support staging a cover with its thumbnail.
- [x] 1.2 Handle replacement, removal, authenticated retrieval, and media cleanup.

## 2. Product screens

- [x] 2.1 Add the cover picker, preview, and existing photo selection to the product form.
- [x] 2.2 Display thumbnails on both Inventory layouts and open the full image from product detail.
- [x] 2.3 Document the feature in the Inventory guide.

## 3. Verification and changelog

- [x] 3.1 Run `go test ./...`, `go vet ./...`, `gopls check`, `make docs-build`, `make docs-check`, `make build`, and `make check`.
- [x] 3.2 Add the changelog fragment with a migration upgrade note and validate it with `make release-check`.
