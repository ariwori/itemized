package api

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"image"
	"image/png"
	"mime/multipart"
	"net/http"
	"net/http/httptest"
	"testing"

	"itemized/internal/media"
)

func TestProductCoverLifecycle(t *testing.T) {
	srv, h, token, _ := setupImageTestServer(t)
	store, err := media.NewDiskStore(t.TempDir())
	if err != nil {
		t.Fatal(err)
	}
	srv.MediaStore = store
	categoryID, locationID := createTestCategoryAndLocation(t, h, token, "Drinks", "Pantry")
	var original bytes.Buffer
	if err := png.Encode(&original, image.NewGray(image.Rect(0, 0, 640, 320))); err != nil {
		t.Fatal(err)
	}
	upload := func() (string, string) {
		response := uploadImageRequest(t, h, "/api/product-cover-images", "cover.png", original.Bytes(), token)
		id := coverUploadID(t, response)
		var thumbnailID string
		if err := srv.DB.QueryRow("SELECT thumbnail_id FROM custom_field_images WHERE id = ?", id).Scan(&thumbnailID); err != nil {
			t.Fatal(err)
		}
		return id, thumbnailID
	}

	firstID, firstThumbnailID := upload()
	path := "/api/custom-field-images/" + firstID
	thumbnail := doReq(t, h, http.MethodGet, path+"?thumbnail=1", nil, token)
	config, format, err := image.DecodeConfig(bytes.NewReader(thumbnail.Body.Bytes()))
	if thumbnail.Code != http.StatusOK || err != nil || format != "jpeg" || config.Width != 160 || config.Height != 80 {
		t.Fatalf("cover thumbnail: status %d, got %v %s (%v)", thumbnail.Code, config, format, err)
	}
	if response := doReq(t, h, http.MethodGet, path, nil, token); response.Code != http.StatusOK || !bytes.Equal(response.Body.Bytes(), original.Bytes()) {
		t.Fatalf("full cover was not preserved: status %d", response.Code)
	}
	if response := doReq(t, h, http.MethodGet, path+"?thumbnail=1", nil, ""); response.Code != http.StatusUnauthorized {
		t.Fatalf("unauthenticated thumbnail returned status %d", response.Code)
	}

	body := map[string]any{"name": "Milk", "category_id": categoryID, "default_location_id": locationID, "cover_image_id": firstID}
	response := doReq(t, h, http.MethodPost, "/api/products", body, token)
	product := decodeCoverProduct(t, response, http.StatusCreated)
	editPath := fmt.Sprintf("/api/products/%d", product.ID)
	list := doReq(t, h, http.MethodGet, "/api/products?status=all", nil, token)
	var listPayload struct{ Products []Product }
	if list.Code != http.StatusOK || json.Unmarshal(list.Body.Bytes(), &listPayload) != nil || len(listPayload.Products) != 1 {
		t.Fatalf("list products: %d %s", list.Code, list.Body.String())
	}
	if p := listPayload.Products[0]; p.CoverImageID == nil || *p.CoverImageID != firstID {
		t.Fatalf("list did not include the saved cover: %+v", p.CoverImageID)
	}

	if err := srv.CleanupOrphanMedia(context.Background(), 0); err != nil {
		t.Fatal(err)
	}
	if response := doReq(t, h, http.MethodGet, path+"?thumbnail=1", nil, token); response.Code != http.StatusOK {
		t.Fatalf("orphan sweep removed a referenced thumbnail: %d", response.Code)
	}

	delete(body, "cover_image_id")
	product = decodeCoverProduct(t, doReq(t, h, http.MethodPatch, editPath, body, token), http.StatusOK)
	if product.CoverImageID == nil || *product.CoverImageID != firstID {
		t.Fatal("update omitting the cover lost the saved image")
	}
	secondID, secondThumbnailID := upload()
	body["cover_image_id"] = secondID
	product = decodeCoverProduct(t, doReq(t, h, http.MethodPatch, editPath, body, token), http.StatusOK)
	if product.CoverImageID == nil || *product.CoverImageID != secondID {
		t.Fatal("update did not save the replacement cover")
	}
	assertImageGone(t, srv, firstID)
	assertCoverThumbnailGone(t, srv, firstThumbnailID)

	body["cover_image_id"] = nil
	product = decodeCoverProduct(t, doReq(t, h, http.MethodPatch, editPath, body, token), http.StatusOK)
	if product.CoverImageID != nil {
		t.Fatal("explicit null did not clear the cover")
	}
	assertImageGone(t, srv, secondID)
	assertCoverThumbnailGone(t, srv, secondThumbnailID)

	orphanID, orphanThumbnailID := upload()
	if err := srv.CleanupOrphanMedia(context.Background(), 0); err != nil {
		t.Fatal(err)
	}
	assertImageGone(t, srv, orphanID)
	assertCoverThumbnailGone(t, srv, orphanThumbnailID)
}

func TestProductCoverCopiesOnlyNonSensitiveProductPhotos(t *testing.T) {
	srv, h, token, patToken := setupImageTestServer(t)
	categoryID, locationID := createTestCategoryAndLocation(t, h, token, "Storage", "Shelf")
	createTestImageField(t, h, token, categoryID, map[string]any{"name": "Box Photo", "scope": "product", "field_type": "image"})
	createTestImageField(t, h, token, categoryID, map[string]any{"name": "Serial Photo", "scope": "product", "field_type": "image", "sensitive": true})
	var original bytes.Buffer
	if err := png.Encode(&original, image.NewGray(image.Rect(0, 0, 64, 32))); err != nil {
		t.Fatal(err)
	}
	photo := uploadTestImage(t, h, token, original.Bytes())
	secret := uploadTestImage(t, h, token, original.Bytes())
	body := map[string]any{"name": "Box", "category_id": categoryID, "default_location_id": locationID,
		"custom_fields": map[string]any{"box_photo": photo, "serial_photo": secret}}
	product := decodeCoverProduct(t, doReq(t, h, http.MethodPost, "/api/products", body, token), http.StatusCreated)
	path := fmt.Sprintf("/api/products/%d", product.ID)

	copyPhoto := func(id, authToken string) *httptest.ResponseRecorder {
		t.Helper()
		var data bytes.Buffer
		form := multipart.NewWriter(&data)
		if err := form.WriteField("source_image_id", id); err != nil {
			t.Fatal(err)
		}
		if err := form.Close(); err != nil {
			t.Fatal(err)
		}
		req := httptest.NewRequest(http.MethodPost, "/api/product-cover-images", &data)
		req.Header.Set("Content-Type", form.FormDataContentType())
		req.Header.Set("Authorization", "Bearer "+authToken)
		response := httptest.NewRecorder()
		h.ServeHTTP(response, req)
		return response
	}

	for _, authToken := range []string{token, patToken} {
		if response := copyPhoto(secret, authToken); response.Code != http.StatusUnprocessableEntity {
			t.Fatalf("sensitive source selection returned %d: %s", response.Code, response.Body)
		}
	}
	body["cover_image_id"] = secret
	if response := doReq(t, h, http.MethodPatch, path, body, token); response.Code != http.StatusUnprocessableEntity {
		t.Fatalf("direct attachment of a sensitive custom image returned %d: %s", response.Code, response.Body)
	}

	coverID := coverUploadID(t, copyPhoto(photo, token))
	if coverID == photo {
		t.Fatal("cover must have its own media reference")
	}
	body["cover_image_id"] = coverID
	decodeCoverProduct(t, doReq(t, h, http.MethodPatch, path, body, token), http.StatusOK)
	body["custom_fields"] = map[string]any{"box_photo": nil}
	decodeCoverProduct(t, doReq(t, h, http.MethodPatch, path, body, token), http.StatusOK)
	assertImageGone(t, srv, photo)
	assertImagePresent(t, srv, coverID)

	if response := doReq(t, h, http.MethodDelete, path, nil, token); response.Code != http.StatusOK {
		t.Fatalf("delete product with a cover: %d %s", response.Code, response.Body)
	}
	assertImageGone(t, srv, coverID)
}

func coverUploadID(t *testing.T, response *httptest.ResponseRecorder) string {
	t.Helper()
	var payload struct{ Image struct{ ID string } }
	if response.Code != http.StatusCreated || json.Unmarshal(response.Body.Bytes(), &payload) != nil || payload.Image.ID == "" {
		t.Fatalf("upload cover: %d %s", response.Code, response.Body)
	}
	return payload.Image.ID
}

func decodeCoverProduct(t *testing.T, response *httptest.ResponseRecorder, status int) Product {
	t.Helper()
	var payload struct{ Product Product }
	if response.Code != status || json.Unmarshal(response.Body.Bytes(), &payload) != nil || payload.Product.ID == 0 {
		t.Fatalf("save product: %d %s", response.Code, response.Body)
	}
	return payload.Product
}

func assertCoverThumbnailGone(t *testing.T, srv *Server, id string) {
	t.Helper()
	rc, err := srv.MediaStore.Open(context.Background(), id)
	if err == nil {
		rc.Close()
	}
	if !errors.Is(err, media.ErrNotFound) {
		t.Fatalf("thumbnail %s not removed: %v", id, err)
	}
}
