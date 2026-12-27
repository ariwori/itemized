package api

import (
	"bytes"
	"encoding/json"
	"fmt"
	"image"
	"image/png"
	"net/http"
	"net/http/httptest"
	"net/netip"
	"strings"
	"testing"
	"time"

	"itemized/internal/domain"
)

func TestLocationBoardStockAndScopedActions(t *testing.T) {
	_, h, token, _ := setupImageTestServer(t)
	categoryID, fridge := createTestCategoryAndLocation(t, h, token, "Food", "Fridge")
	createLocation := func(name string, parent *int64) int64 {
		t.Helper()
		response := doReq(t, h, http.MethodPost, "/api/locations", map[string]any{"name": name, "parent_id": parent}, token)
		var created struct{ Location Location }
		if response.Code != http.StatusCreated || json.Unmarshal(response.Body.Bytes(), &created) != nil {
			t.Fatalf("create location: %d %s", response.Code, response.Body)
		}
		return created.Location.ID
	}
	drawer := createLocation("Drawer", &fridge)
	pantry := createLocation("Pantry", nil)

	var product int64
	purchase := func(location int64, days int) int64 {
		t.Helper()
		body := map[string]any{
			"location_id": location, "quantity": 1, "label_print_mode": "none",
			"due_on_date": todayUTC().AddDate(0, 0, days).Format(domain.DateLayout),
		}
		if product == 0 {
			body["new_product"] = map[string]any{"name": "Eggs", "category_id": categoryID, "default_location_id": fridge}
		} else {
			body["product_id"] = product
		}
		response := doReq(t, h, http.MethodPost, "/api/workflows/purchase", body, token)
		var result struct {
			Product Product
			Items   []Item
		}
		if response.Code != http.StatusCreated || json.Unmarshal(response.Body.Bytes(), &result) != nil || len(result.Items) != 1 {
			t.Fatalf("purchase: %d %s", response.Code, response.Body)
		}
		product = result.Product.ID
		return result.Items[0].ID
	}
	purchase(pantry, -9)
	purchase(fridge, 2)
	first := purchase(drawer, -1)
	purchase(drawer, 14)

	boardPath := fmt.Sprintf("/api/locations/%d/board", fridge)
	readBoard := func(suffix string) []locationBoardCard {
		t.Helper()
		response := doReq(t, h, http.MethodGet, boardPath+suffix, nil, token)
		var result struct{ Cards []locationBoardCard }
		if response.Code != http.StatusOK || json.Unmarshal(response.Body.Bytes(), &result) != nil {
			t.Fatalf("read board: %d %s", response.Code, response.Body)
		}
		return result.Cards
	}
	cards := readBoard("")
	if len(cards) != 2 || cards[0].LocationID != drawer || cards[0].LocationName != "Fridge > Drawer" || cards[0].Quantity != 2 ||
		cards[0].Unopened != 2 || cards[0].Status != "overdue" ||
		cards[1].LocationID != fridge || cards[1].Status != "due_soon" {
		t.Fatalf("unexpected stock cards: %+v", cards)
	}
	if cards := readBoard("?scope=direct"); len(cards) != 1 || cards[0].LocationID != fridge {
		t.Fatalf("unexpected direct stock: %+v", cards)
	}

	productPath := fmt.Sprintf("/api/products/%d", product)
	response := doReq(t, h, http.MethodPost, fmt.Sprintf("%s/open-next?location_id=%d", productPath, drawer), nil, token)
	var opened struct{ Item Item }
	if response.Code != http.StatusOK || json.Unmarshal(response.Body.Bytes(), &opened) != nil ||
		opened.Item.ID != first || opened.Item.OpenedOnDate == nil {
		t.Fatalf("scoped open: %d %s", response.Code, response.Body)
	}
	response = doReq(t, h, http.MethodPost, productPath+"/consume-quantity", map[string]any{"location_id": drawer, "quantity": 3}, token)
	if conflict := readQuantityTestResult(t, response, http.StatusConflict); conflict.AvailableCount != 2 {
		t.Fatalf("unexpected scoped availability: %+v", conflict)
	}
	response = doReq(t, h, http.MethodPost, productPath+"/consume-quantity", map[string]any{"location_id": drawer, "quantity": 2}, token)
	batch := readQuantityTestResult(t, response, http.StatusOK)
	if cards := readBoard(""); len(cards) != 1 || cards[0].LocationID != fridge || cards[0].Quantity != 1 {
		t.Fatalf("scoped consumption affected another location: %+v", cards)
	}
	response = doReq(t, h, http.MethodPost, "/api/items/consumption-batches/"+batch.BatchID+"/undo", nil, token)
	if response.Code != http.StatusOK || len(readBoard("")) != 2 {
		t.Fatalf("scoped undo: %d %s", response.Code, response.Body)
	}
}

func TestLocationBoardShareAccessAndRevocation(t *testing.T) {
	s, h, admin, personalToken := setupImageTestServer(t)
	_, fridge := createTestCategoryAndLocation(t, h, admin, "Food", "Fridge")
	body := []byte(fmt.Sprintf(`{"location_id":%d,"include_children":true,"source_network":"192.168.50.0/24","expires_in_days":7}`, fridge))
	s.BoardTrustedProxies = []netip.Prefix{netip.MustParsePrefix("127.0.0.1/32")}
	call := func(method, url, bearer, remote, forwarded, proto string, data []byte) *httptest.ResponseRecorder {
		t.Helper()
		req := httptest.NewRequest(method, url, bytes.NewReader(data))
		req.RemoteAddr = remote + ":1234"
		if forwarded != "" {
			req.Header.Set("X-Forwarded-For", forwarded)
			req.Header.Set("X-Forwarded-Proto", proto)
		}
		if bearer != "" {
			req.Header.Set("Authorization", "Bearer "+bearer)
		}
		req.Header.Set("Content-Type", "application/json")
		rec := httptest.NewRecorder()
		h.ServeHTTP(rec, req)
		return rec
	}
	createPath := "https://itemized.test/api/board-shares"
	readPath := "https://itemized.test/api/shared-board"
	if rec := call(http.MethodPost, createPath, personalToken, "192.168.50.2", "", "", body); rec.Code != http.StatusForbidden {
		t.Fatalf("personal API token created a share: %d %s", rec.Code, rec.Body)
	}
	created := call(http.MethodPost, createPath, admin, "192.168.50.2", "", "", body)
	var result struct {
		Share locationBoardShare
		Token string
		URL   string
		QR    []byte `json:"qr_png"`
	}
	if created.Code != http.StatusCreated || json.Unmarshal(created.Body.Bytes(), &result) != nil || result.Token == "" {
		t.Fatalf("create share: %d %s", created.Code, created.Body)
	}
	if result.Share.ExpiresAt == nil || result.URL != "https://itemized.test/shared-board#"+result.Token {
		t.Fatal("timed share returned an invalid expiry or URL")
	}
	if _, err := png.Decode(bytes.NewReader(result.QR)); err != nil {
		t.Fatalf("decode share QR PNG: %v", err)
	}
	viewPath := fmt.Sprintf("%s/%d", createPath, result.Share.ID)
	viewed := call(http.MethodGet, viewPath, admin, "192.168.50.2", "", "", nil)
	var viewResult struct {
		Share locationBoardShare
		URL   string
		QR    []byte `json:"qr_png"`
	}
	if viewed.Code != http.StatusOK || json.Unmarshal(viewed.Body.Bytes(), &viewResult) != nil ||
		viewResult.URL != result.URL {
		t.Fatalf("view existing share: %d %s", viewed.Code, viewed.Body)
	}
	if _, err := png.Decode(bytes.NewReader(viewResult.QR)); err != nil {
		t.Fatalf("decode returned share QR PNG: %v", err)
	}
	if rec := call(http.MethodGet, viewPath, personalToken, "192.168.50.2", "", "", nil); rec.Code != http.StatusForbidden {
		t.Fatalf("personal API token viewed a share: %d %s", rec.Code, rec.Body)
	}
	if rec := doReq(t, h, http.MethodGet, "/api/board-shares", nil, admin); rec.Code != http.StatusOK || strings.Contains(rec.Body.String(), "token") {
		t.Fatalf("list shares exposed token data: %d %s", rec.Code, rec.Body)
	}
	for _, tc := range []struct {
		name, url, token, remote, forwarded, proto string
		want                                       int
	}{
		{"permitted client", readPath, result.Token, "192.168.50.9", "", "", http.StatusOK},
		{"permitted proxied HTTPS client", "http://itemized.test/api/shared-board", result.Token, "127.0.0.1", "192.168.50.9", "https", http.StatusOK},
		{"permitted proxied HTTP client", "http://itemized.test/api/shared-board", result.Token, "127.0.0.1", "192.168.50.9", "http", http.StatusOK},
		{"missing token", readPath, "", "192.168.50.9", "", "", http.StatusForbidden},
		{"private HTTP client", "http://itemized.test/api/shared-board", result.Token, "192.168.50.9", "", "", http.StatusOK},
		{"private HTTP client outside the share network", "http://itemized.test/api/shared-board", result.Token, "192.168.51.9", "", "", http.StatusForbidden},
		{"HTTP client sending untrusted forwarding headers", "http://itemized.test/api/shared-board", result.Token, "192.168.50.9", "203.0.113.4", "https", http.StatusForbidden},
		{"untrusted remote with forged header", readPath, result.Token, "203.0.113.4", "192.168.50.9", "https", http.StatusForbidden},
		{"proxied remote with forged header", "http://itemized.test/api/shared-board", result.Token, "127.0.0.1", "192.168.50.9, 203.0.113.4", "http", http.StatusForbidden},
	} {
		t.Run(tc.name, func(t *testing.T) {
			rec := call(http.MethodGet, tc.url, tc.token, tc.remote, tc.forwarded, tc.proto, nil)
			if rec.Code != tc.want || !strings.Contains(rec.Header().Get("Cache-Control"), "no-store") {
				t.Fatalf("want %d with no-store, got %d %s", tc.want, rec.Code, rec.Body)
			}
			if tc.want == http.StatusOK && !strings.Contains(rec.Body.String(), "Fridge") {
				t.Fatalf("expected shared location: %s", rec.Body)
			}
		})
	}
	if rec := doReq(t, h, http.MethodGet, "/api/products", nil, result.Token); rec.Code != http.StatusUnauthorized {
		t.Fatalf("share token granted inventory access: %d", rec.Code)
	}
	if _, err := s.DB.Exec("UPDATE location_board_shares SET expires_at = ? WHERE id = ?", time.Now().Unix(), result.Share.ID); err != nil {
		t.Fatal(err)
	}
	if rec := call(http.MethodGet, readPath, result.Token, "192.168.50.9", "", "", nil); rec.Code != http.StatusForbidden {
		t.Fatalf("expired share still accessible: %d", rec.Code)
	}
	if _, err := s.DB.Exec("UPDATE location_board_shares SET expires_at = ? WHERE id = ?", result.Share.ExpiresAt, result.Share.ID); err != nil {
		t.Fatal(err)
	}
	if rec := doReq(t, h, http.MethodDelete, fmt.Sprintf("/api/board-shares/%d", result.Share.ID), nil, admin); rec.Code != http.StatusNoContent {
		t.Fatalf("revoke: %d %s", rec.Code, rec.Body)
	}
	if rec := call(http.MethodGet, readPath, result.Token, "192.168.50.9", "", "", nil); rec.Code != http.StatusForbidden {
		t.Fatalf("revoked share still accessible: %d", rec.Code)
	}
	if rec := call(http.MethodGet, viewPath, admin, "192.168.50.2", "", "", nil); rec.Code != http.StatusNotFound {
		t.Fatalf("revoked share still viewable: %d %s", rec.Code, rec.Body)
	}

	body = []byte(fmt.Sprintf(`{"location_id":%d,"source_network":"203.0.113.4"}`, fridge))
	if rec := call(http.MethodPost, createPath, admin, "192.168.50.2", "", "", body); rec.Code != http.StatusUnprocessableEntity {
		t.Fatalf("missing expiry became permanent: %d", rec.Code)
	}
	body = []byte(fmt.Sprintf(`{"location_id":%d,"source_network":"203.0.113.4","expires_in_days":0}`, fridge))
	created = call(http.MethodPost, "http://itemized.test:8080/api/board-shares", admin, "192.168.50.2", "", "", body)
	if created.Code != http.StatusCreated || json.Unmarshal(created.Body.Bytes(), &result) != nil ||
		result.Share.ExpiresAt != nil || result.URL != "http://itemized.test:8080/shared-board#"+result.Token {
		t.Fatal("permanent share returned an invalid expiry or URL")
	}
	if rec := doReq(t, h, http.MethodGet, "/api/board-shares", nil, admin); rec.Code != http.StatusOK ||
		!strings.Contains(rec.Body.String(), `"expires_at":null`) || strings.Contains(rec.Body.String(), result.Token) {
		t.Fatalf("permanent share missing or token exposed: %d", rec.Code)
	}
	if rec := call(http.MethodGet, readPath, result.Token, "203.0.113.4", "", "", nil); rec.Code != http.StatusOK {
		t.Fatalf("permanent share inaccessible: %d", rec.Code)
	}
	if rec := call(http.MethodGet, "https://itemized.test/api/shared-board", result.Token, "127.0.0.1", "203.0.113.4", "http", nil); rec.Code != http.StatusForbidden {
		t.Fatalf("public HTTP received access through a re-encrypting proxy: %d", rec.Code)
	}
	if rec := doReq(t, h, http.MethodDelete, fmt.Sprintf("/api/board-shares/%d", result.Share.ID), nil, admin); rec.Code != http.StatusNoContent {
		t.Fatalf("permanent share revoke: %d %s", rec.Code, rec.Body)
	}
	if rec := call(http.MethodGet, readPath, result.Token, "203.0.113.4", "", "", nil); rec.Code != http.StatusForbidden {
		t.Fatalf("revoked permanent share still accessible: %d", rec.Code)
	}
	if rec := call(http.MethodGet, fmt.Sprintf("%s/%d", createPath, result.Share.ID), admin, "192.168.50.2", "", "", nil); rec.Code != http.StatusNotFound {
		t.Fatalf("revoked permanent share still viewable: %d %s", rec.Code, rec.Body)
	}
}

func TestSharedBoardThumbnailAccess(t *testing.T) {
	s, h, admin, _ := setupImageTestServer(t)
	category, kitchen := createTestCategoryAndLocation(t, h, admin, "Food", "Kitchen")
	fridge := createTestLocationForCatDefaults(t, h, admin, "Fridge", &kitchen, false)
	drawer := createTestLocationForCatDefaults(t, h, admin, "Drawer", &fridge.ID, false)
	var original bytes.Buffer
	if err := png.Encode(&original, image.NewGray(image.Rect(0, 0, 320, 240))); err != nil {
		t.Fatal(err)
	}
	cover := coverUploadID(t, uploadImageRequest(t, h, "/api/product-cover-images", "eggs.png", original.Bytes(), admin))
	product := createBulkTestProduct(t, h, admin, map[string]any{
		"name": "Eggs", "category_id": category, "default_location_id": drawer.ID, "cover_image_id": cover,
	})
	purchase := doReq(t, h, http.MethodPost, "/api/workflows/purchase", map[string]any{
		"product_id": product, "quantity": 1, "location_id": drawer.ID, "label_print_mode": "none",
	}, admin)
	if purchase.Code != http.StatusCreated {
		t.Fatalf("purchase: %d %s", purchase.Code, purchase.Body)
	}

	const base = "https://itemized.test/api/"
	share := func(include bool, source string) string {
		t.Helper()
		response := doReq(t, h, http.MethodPost, base+"board-shares", map[string]any{
			"location_id": fridge.ID, "include_children": include, "source_network": source, "expires_in_days": 1,
		}, admin)
		var result struct{ Token string }
		if response.Code != http.StatusCreated || json.Unmarshal(response.Body.Bytes(), &result) != nil || result.Token == "" {
			t.Fatalf("create share: %d %s", response.Code, response.Body)
		}
		return result.Token
	}
	// httptest.NewRequest uses 192.0.2.1 as the default client address.
	token := share(true, "192.0.2.1")
	board := doReq(t, h, http.MethodGet, base+"shared-board", nil, token)
	var result struct{ Cards []locationBoardCard }
	if board.Code != http.StatusOK || json.Unmarshal(board.Body.Bytes(), &result) != nil || len(result.Cards) != 1 ||
		result.Cards[0].LocationName != "Kitchen > Fridge > Drawer" ||
		result.Cards[0].CoverImageID == nil || *result.Cards[0].CoverImageID != cover {
		t.Fatalf("shared board: %d %s", board.Code, board.Body)
	}
	thumbnail := func(bearer string, want int) *httptest.ResponseRecorder {
		t.Helper()
		rec := doReq(t, h, http.MethodGet, base+"shared-board/thumbnails/"+cover, nil, bearer)
		if rec.Code != want || !strings.Contains(rec.Header().Get("Cache-Control"), "no-store") {
			t.Fatalf("thumbnail: want %d with no-store, got %d", want, rec.Code)
		}
		return rec
	}
	rec := thumbnail(token, http.StatusOK)
	config, format, err := image.DecodeConfig(bytes.NewReader(rec.Body.Bytes()))
	if err != nil || format != "jpeg" || config.Width != 160 || config.Height != 120 {
		t.Fatalf("expected generated thumbnail, got %v %s (%v)", config, format, err)
	}
	if rec := doReq(t, h, http.MethodGet, base+"custom-field-images/"+cover, nil, token); rec.Code != http.StatusUnauthorized {
		t.Fatalf("share granted access to original: %d", rec.Code)
	}
	thumbnail("", http.StatusForbidden)
	thumbnail(share(true, "192.0.2.2"), http.StatusForbidden)
	thumbnail(share(false, "192.0.2.1"), http.StatusNotFound)

	exec := func(query string, args ...any) {
		t.Helper()
		if _, err := s.DB.Exec(query, args...); err != nil {
			t.Fatal(err)
		}
	}
	field := createTestImageField(t, h, admin, category, map[string]any{
		"name": "Private photo", "scope": "product", "field_type": "image", "sensitive": true,
	})
	exec("INSERT INTO product_custom_field_values (product_id, field_id, value_image_id, updated_at) VALUES (?, ?, ?, CURRENT_TIMESTAMP)", product, field.ID, cover)
	thumbnail(token, http.StatusNotFound)
	exec("DELETE FROM product_custom_field_values WHERE field_id = ?", field.ID)
	exec("UPDATE products SET cover_image_id = NULL WHERE id = ?", product)
	thumbnail(token, http.StatusNotFound)
	exec("UPDATE products SET cover_image_id = ? WHERE id = ?", cover, product)
	thumbnail(token, http.StatusOK)
	exec("UPDATE items SET consumed_on_date = CURRENT_DATE WHERE product_id = ?", product)
	thumbnail(token, http.StatusNotFound)
	exec("UPDATE location_board_shares SET expires_at = 1")
	thumbnail(token, http.StatusForbidden)
	exec("DELETE FROM location_board_shares")
	thumbnail(token, http.StatusForbidden)
}

func TestBoardShareSettings(t *testing.T) {
	s, h, admin, personalToken := setupImageTestServer(t)
	_, fridge := createTestCategoryAndLocation(t, h, admin, "Food", "Fridge")
	s.BoardTrustedProxies = []netip.Prefix{netip.MustParsePrefix("127.0.0.1/32")}
	call := func(method, target, bearer, payload string) *httptest.ResponseRecorder {
		t.Helper()
		req := httptest.NewRequest(method, target, strings.NewReader(payload))
		req.RemoteAddr = "192.168.50.2:1234"
		if bearer != "" {
			req.Header.Set("Authorization", "Bearer "+bearer)
		}
		req.Header.Set("Content-Type", "application/json")
		rec := httptest.NewRecorder()
		h.ServeHTTP(rec, req)
		return rec
	}
	settingsPath := "https://itemized.test/api/board-shares/settings"
	readSettings := func() struct {
		BaseURL    string `json:"base_url"`
		FooterText string `json:"footer_text"`
	} {
		t.Helper()
		rec := call(http.MethodGet, settingsPath, admin, "")
		var result struct {
			BaseURL    string `json:"base_url"`
			FooterText string `json:"footer_text"`
		}
		if rec.Code != http.StatusOK || json.Unmarshal(rec.Body.Bytes(), &result) != nil {
			t.Fatalf("read board settings: %d %s", rec.Code, rec.Body)
		}
		return result
	}
	if initial := readSettings(); initial.BaseURL != "" || initial.FooterText != "" {
		t.Fatalf("initial board settings = %+v, want empty", initial)
	}

	for _, invalid := range []string{
		"ftp://board.example.com",
		"/boards",
		"https://board.example.com?x=1",
		"https://board.example.com/#section",
		"https://user:password@board.example.com",
		"https://board.example.com/api/hassio_ingress/token",
		"https://board example.com",
	} {
		payload, _ := json.Marshal(map[string]string{"base_url": invalid})
		if rec := call(http.MethodPatch, settingsPath, admin, string(payload)); rec.Code != http.StatusUnprocessableEntity {
			t.Fatalf("invalid board base URL %q: %d %s", invalid, rec.Code, rec.Body)
		}
	}
	if invalid := readSettings(); invalid.BaseURL != "" || invalid.FooterText != "" {
		t.Fatalf("invalid updates changed board settings to %+v", invalid)
	}
	if rec := call(http.MethodPatch, settingsPath, admin, `{}`); rec.Code != http.StatusUnprocessableEntity {
		t.Fatalf("missing settings fields: %d %s", rec.Code, rec.Body)
	}

	setPayload, _ := json.Marshal(map[string]string{"base_url": "https://board.example.com/itemized/"})
	set := call(http.MethodPatch, settingsPath, admin, string(setPayload))
	var setResult struct {
		BaseURL string `json:"base_url"`
	}
	if set.Code != http.StatusOK || json.Unmarshal(set.Body.Bytes(), &setResult) != nil ||
		setResult.BaseURL != "https://board.example.com/itemized" {
		t.Fatalf("set board base URL: %d %s", set.Code, set.Body)
	}
	if got := readSettings(); got.BaseURL != "https://board.example.com/itemized" || got.FooterText != "" {
		t.Fatalf("board settings after base URL update = %+v", got)
	}

	footerPayload, _ := json.Marshal(map[string]string{"footer_text": "  Kitchen   board  "})
	footerSet := call(http.MethodPatch, settingsPath, admin, string(footerPayload))
	var footerSetResult struct {
		BaseURL    string `json:"base_url"`
		FooterText string `json:"footer_text"`
	}
	if footerSet.Code != http.StatusOK || json.Unmarshal(footerSet.Body.Bytes(), &footerSetResult) != nil ||
		footerSetResult.BaseURL != "https://board.example.com/itemized" || footerSetResult.FooterText != "Kitchen board" {
		t.Fatalf("set board footer text: %d %s", footerSet.Code, footerSet.Body)
	}

	tooLongPayload, _ := json.Marshal(map[string]string{
		"base_url":    "",
		"footer_text": strings.Repeat("x", 61),
	})
	if rec := call(http.MethodPatch, settingsPath, admin, string(tooLongPayload)); rec.Code != http.StatusUnprocessableEntity {
		t.Fatalf("too-long board footer text: %d %s", rec.Code, rec.Body)
	}
	if got := readSettings(); got.BaseURL != "https://board.example.com/itemized" || got.FooterText != "Kitchen board" {
		t.Fatalf("invalid footer text changed board settings to %+v", got)
	}

	boardPath := fmt.Sprintf("https://itemized.test/api/locations/%d/board", fridge)
	boardRec := call(http.MethodGet, boardPath, admin, "")
	var boardResult struct {
		FooterText string `json:"footer_text"`
	}
	if boardRec.Code != http.StatusOK || json.Unmarshal(boardRec.Body.Bytes(), &boardResult) != nil ||
		boardResult.FooterText != "Kitchen board" {
		t.Fatalf("signed-in board footer text: %d %s", boardRec.Code, boardRec.Body)
	}

	createPayload := fmt.Sprintf(`{"location_id":%d,"include_children":true,"source_network":"192.168.50.0/24","expires_in_days":0}`, fridge)
	created := call(http.MethodPost, "https://itemized.test/api/board-shares", admin, createPayload)
	var createdResult struct {
		Share locationBoardShare `json:"share"`
		Token string             `json:"token"`
		URL   string             `json:"url"`
		QR    []byte             `json:"qr_png"`
	}
	if created.Code != http.StatusCreated || json.Unmarshal(created.Body.Bytes(), &createdResult) != nil ||
		createdResult.Token == "" {
		t.Fatalf("create share with board base URL: %d %s", created.Code, created.Body)
	}
	expected := "https://board.example.com/itemized/shared-board#" + createdResult.Token
	if createdResult.URL != expected {
		t.Fatalf("created share URL = %q, want %q", createdResult.URL, expected)
	}
	if _, err := png.Decode(bytes.NewReader(createdResult.QR)); err != nil {
		t.Fatalf("decode configured share QR PNG: %v", err)
	}
	sharedRec := call(http.MethodGet, "https://itemized.test/api/shared-board", createdResult.Token, "")
	var sharedResult struct {
		FooterText string `json:"footer_text"`
	}
	if sharedRec.Code != http.StatusOK || json.Unmarshal(sharedRec.Body.Bytes(), &sharedResult) != nil ||
		sharedResult.FooterText != "Kitchen board" {
		t.Fatalf("shared board footer text: %d %s", sharedRec.Code, sharedRec.Body)
	}

	viewPath := fmt.Sprintf("https://itemized.test/api/board-shares/%d", createdResult.Share.ID)
	view := call(http.MethodGet, viewPath, admin, "")
	var viewResult struct {
		URL string `json:"url"`
		QR  []byte `json:"qr_png"`
	}
	if view.Code != http.StatusOK || json.Unmarshal(view.Body.Bytes(), &viewResult) != nil ||
		viewResult.URL != expected {
		t.Fatalf("view share with board base URL: %d %s", view.Code, view.Body)
	}
	if _, err := png.Decode(bytes.NewReader(viewResult.QR)); err != nil {
		t.Fatalf("decode viewed configured share QR PNG: %v", err)
	}

	invalidPayload, _ := json.Marshal(map[string]string{"base_url": "ftp://bad.example.com"})
	if rec := call(http.MethodPatch, settingsPath, admin, string(invalidPayload)); rec.Code != http.StatusUnprocessableEntity {
		t.Fatalf("invalid board base URL update: %d %s", rec.Code, rec.Body)
	}
	if got := readSettings(); got.BaseURL != "https://board.example.com/itemized" || got.FooterText != "Kitchen board" {
		t.Fatalf("invalid base URL update changed board settings to %+v", got)
	}
	if rec := call(http.MethodGet, settingsPath, personalToken, ""); rec.Code != http.StatusForbidden {
		t.Fatalf("personal API token read board settings: %d %s", rec.Code, rec.Body)
	}
	if rec := call(http.MethodPatch, settingsPath, personalToken, `{"base_url":""}`); rec.Code != http.StatusForbidden {
		t.Fatalf("personal API token changed board settings: %d %s", rec.Code, rec.Body)
	}

	clear := call(http.MethodPatch, settingsPath, admin, `{"base_url":""}`)
	cleared := readSettings()
	if clear.Code != http.StatusOK || cleared.BaseURL != "" || cleared.FooterText != "Kitchen board" {
		t.Fatalf("clear board base URL: %d %s", clear.Code, clear.Body)
	}
	fallback := call(http.MethodGet, viewPath, admin, "")
	fallbackURL := "https://itemized.test/shared-board#" + createdResult.Token
	if fallback.Code != http.StatusOK || json.Unmarshal(fallback.Body.Bytes(), &viewResult) != nil ||
		viewResult.URL != fallbackURL {
		t.Fatalf("fallback share URL = %d %s, want %q", fallback.Code, fallback.Body, fallbackURL)
	}
	clearFooter := call(http.MethodPatch, settingsPath, admin, `{"footer_text":""}`)
	if clearFooter.Code != http.StatusOK {
		t.Fatalf("clear board footer text: %d %s", clearFooter.Code, clearFooter.Body)
	}
	if got := readSettings(); got.BaseURL != "" || got.FooterText != "" {
		t.Fatalf("clearing board footer text left settings %+v", got)
	}
}
