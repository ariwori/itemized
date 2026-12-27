## Implementation

- [x] Connect photo selection and reviewed suggestions to Scan Purchase.
- [x] Bundle local PaddleOCR models and provide explicit AI vision using the existing model configuration.
- [x] Preserve the selected cover and confirmed dates in the purchase transaction.
- [x] Update the scanner guide and add a changelog fragment.

## Verification

- [x] Run `go test ./...`, `go vet ./...`, `gopls check`, `make docs-build`, `make docs-check`, `make build`, and `make check`.
- [x] Verify browser OCR from the built app under a deployment base path with external requests blocked.
