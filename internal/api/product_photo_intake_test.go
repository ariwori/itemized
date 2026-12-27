package api

import (
	"bytes"
	"encoding/json"
	"fmt"
	"image"
	"image/png"
	"io"
	"mime/multipart"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"itemized/internal/llm"
)

func TestRecognizeProductPhotosUsesVisionWithoutCreatingInventory(t *testing.T) {
	srv, h, token, _ := setupImageTestServer(t)
	recognize := func() *httptest.ResponseRecorder {
		t.Helper()
		var data bytes.Buffer
		form := multipart.NewWriter(&data)
		part, err := form.CreateFormFile("files", "package.jpg")
		if err != nil {
			t.Fatal(err)
		}
		_, _ = part.Write(receiptJPEG)
		if err := form.Close(); err != nil {
			t.Fatal(err)
		}
		req := httptest.NewRequest(http.MethodPost, "/api/workflows/purchase/recognize-photos", &data)
		req.Header.Set("Authorization", "Bearer "+token)
		req.Header.Set("Content-Type", form.FormDataContentType())
		response := httptest.NewRecorder()
		h.ServeHTTP(response, req)
		return response
	}

	if response := recognize(); response.Code != http.StatusBadRequest {
		t.Fatalf("unconfigured recognition: %d %s", response.Code, response.Body)
	}
	configureReceiptMatching(t, h, token)
	srv.LLM.HTTPClient = &http.Client{
		Transport: apiRoundTripFunc(func(req *http.Request) (*http.Response, error) {
			body, _ := io.ReadAll(req.Body)
			if !strings.Contains(string(body), "data:image/jpeg") || !strings.Contains(string(body), productPhotoPromptMarker) {
				t.Fatalf("vision request missing package prompt or photo")
			}
			content := `{"name":"Milk","expiration_date":"2026-12-29"}`
			return &http.Response{
				StatusCode: http.StatusOK,
				Body:       io.NopCloser(strings.NewReader(fmt.Sprintf(`{"choices":[{"message":{"content":%q}}]}`, content))),
			}, nil
		}),
	}
	response := recognize()
	var suggestion llm.ProductPhotoSuggestion
	if response.Code != http.StatusOK || json.Unmarshal(response.Body.Bytes(), &suggestion) != nil || suggestion.ExpirationDate != "2026-12-29" {
		t.Fatalf("recognized packaging date: %d %s", response.Code, response.Body)
	}
	var count int
	if err := srv.DB.QueryRow("SELECT COUNT(*) FROM products").Scan(&count); err != nil || count != 0 {
		t.Fatalf("recognition changed inventory: %d (%v)", count, err)
	}
}

const productPhotoPromptMarker = "Read photos of one product"

func TestPhotoIntakePurchaseDestinations(t *testing.T) {
	for _, destination := range []string{"immediate", "cart"} {
		t.Run(destination, func(t *testing.T) {
			srv, h, token, _ := setupImageTestServer(t)
			categoryID, locationID := createTestCategoryAndLocation(t, h, token, "Drinks", "Shelf")
			var imageData bytes.Buffer
			if err := png.Encode(&imageData, image.NewGray(image.Rect(0, 0, 96, 48))); err != nil {
				t.Fatal(err)
			}
			cover := coverUploadID(t, uploadImageRequest(t, h, "/api/product-cover-images", "cover.png", imageData.Bytes(), token))
			body := map[string]any{
				"new_product":    map[string]any{"name": "Milk", "category_id": categoryID, "default_location_id": locationID},
				"cover_image_id": cover,
				"quantity":       2, "due_on_date": "2027-04-30", "label_print_mode": "none",
				"shelf_life": map[string]any{"value": 4, "unit": "months"},
			}
			path := "/api/workflows/purchase"
			if destination == "cart" {
				path = "/api/shopping/cart"
			}
			response := doReq(t, h, http.MethodPost, path, body, token)
			if response.Code != http.StatusCreated {
				t.Fatalf("record purchase: %d %s", response.Code, response.Body)
			}
			if destination == "cart" {
				response = doReq(t, h, http.MethodPost, "/api/shopping/cart/commit", nil, token)
				if response.Code != http.StatusOK {
					t.Fatalf("commit purchase: %d %s", response.Code, response.Body)
				}
			}
			var productID int64
			var savedCover string
			if err := srv.DB.QueryRow("SELECT id, cover_image_id FROM products WHERE name = 'Milk'").Scan(&productID, &savedCover); err != nil || savedCover != cover {
				t.Fatalf("cover not saved with purchase: %q (%v)", savedCover, err)
			}
			response = doReq(t, h, http.MethodGet, fmt.Sprintf("/api/products/%d", productID), nil, token)
			var detail struct{ Items []Item }
			if response.Code != http.StatusOK || json.Unmarshal(response.Body.Bytes(), &detail) != nil || len(detail.Items) != 2 {
				t.Fatalf("load purchased items: %d %s", response.Code, response.Body)
			}
			for _, item := range detail.Items {
				if item.DueOnDate == nil || *item.DueOnDate != "2027-04-30" || item.ShelfLife == nil || *item.ShelfLife != (packagedShelfLife{Value: 4, Unit: "months"}) {
					t.Fatalf("dates or shelf life missing: %+v", item)
				}
			}
		})
	}
}
