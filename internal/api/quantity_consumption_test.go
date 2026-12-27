package api

import (
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"reflect"
	"testing"
)

type quantityTestResult struct {
	BatchID        string `json:"batch_id"`
	ConsumedCount  int    `json:"consumed_count"`
	AvailableCount int    `json:"available_count"`
}

func TestQuantityConsumptionUsesPackageStockUnitsAndUndoesBatch(t *testing.T) {
	srv, h, token, _ := setupImageTestServer(t)
	categoryID, locationID := createTestCategoryAndLocation(t, h, token, "Food", "Fridge")
	const boxCode = "012345678905"
	const caseCode = "036000291452"

	response := doReq(t, h, http.MethodPost, "/api/workflows/purchase", map[string]any{
		"new_product": map[string]any{
			"name": "Eggs", "category_id": categoryID, "default_location_id": locationID,
		},
		"barcode": boxCode, "barcode_quantity": 10, "second_barcode": caseCode,
		"second_barcode_quantity": 60, "quantity": 10, "label_print_mode": "none",
	}, token)
	var purchase struct {
		Product Product
		Items   []Item
	}
	if response.Code != http.StatusCreated || json.Unmarshal(response.Body.Bytes(), &purchase) != nil || len(purchase.Items) != 10 {
		t.Fatalf("purchase ten stock units: %d %s", response.Code, response.Body)
	}

	var variantID int64
	for _, pack := range []struct {
		barcode string
		count   int
	}{{boxCode, 10}, {caseCode, 60}} {
		response := doReq(t, h, http.MethodPost, "/api/scan/resolve", map[string]any{"input": pack.barcode}, token)
		var scan struct {
			Kind      string
			Barcode   Barcode
			VariantID int64 `json:"variant_id"`
		}
		if response.Code != http.StatusOK || json.Unmarshal(response.Body.Bytes(), &scan) != nil ||
			scan.Kind != "barcode" || scan.Barcode.DefaultQuantity != pack.count || scan.VariantID == 0 {
			t.Fatalf("resolve pack of %d: %d %s", pack.count, response.Code, response.Body)
		}
		if variantID != 0 && variantID != scan.VariantID {
			t.Fatal("box and case barcodes should identify the same stock variant")
		}
		variantID = scan.VariantID
	}

	for _, item := range []struct {
		index   int
		dueDate string
		created string
	}{
		{0, "2027-02-01", "2026-12-01T00:00:00Z"},
		{1, "2027-01-01", "2026-12-15T00:00:00Z"},
		{2, "2027-01-01", "2026-12-12T00:00:00Z"},
		{3, "2027-01-01", "2026-12-13T00:00:00Z"},
		{4, "2027-01-01", "2026-12-14T00:00:00Z"},
	} {
		if _, err := srv.DB.Exec("UPDATE items SET due_on_date = ?, created_at = ? WHERE id = ?", item.dueDate, item.created, purchase.Items[item.index].ID); err != nil {
			t.Fatal(err)
		}
	}

	parent := fmt.Sprintf("/api/products/%d", purchase.Product.ID)
	response = doReq(t, h, http.MethodPost, parent+"/variants", map[string]any{"name": "Duck eggs"}, token)
	var other struct{ Variant Variant }
	if response.Code != http.StatusCreated || json.Unmarshal(response.Body.Bytes(), &other) != nil || other.Variant.ID == 0 {
		t.Fatalf("create second variant: %d %s", response.Code, response.Body)
	}
	response = doReq(t, h, http.MethodPost, "/api/workflows/purchase", map[string]any{
		"product_id": purchase.Product.ID, "variant_id": other.Variant.ID, "location_id": locationID,
		"quantity": 1, "due_on_date": "2026-12-28", "label_print_mode": "none",
	}, token)
	if response.Code != http.StatusCreated {
		t.Fatalf("purchase other variant: %d %s", response.Code, response.Body)
	}

	response = doReq(t, h, http.MethodPost, parent+"/consume-quantity", map[string]any{"quantity": 3, "variant_id": variantID}, token)
	batch := readQuantityTestResult(t, response, http.StatusOK)
	if batch.ConsumedCount != 3 || batch.AvailableCount != 7 || batch.BatchID == "" {
		t.Fatalf("quantity result: %+v", batch)
	}
	wantIDs := []int64{purchase.Items[2].ID, purchase.Items[3].ID, purchase.Items[4].ID}
	if got := consumedStockIDs(t, srv, purchase.Product.ID); !reflect.DeepEqual(got, wantIDs) {
		t.Fatalf("consumed IDs %v, want earliest due in variant %v", got, wantIDs)
	}

	response = doReq(t, h, http.MethodPost, parent+"/consume-quantity", map[string]any{"quantity": 8, "variant_id": variantID}, token)
	if stock := readQuantityTestResult(t, response, http.StatusConflict); stock.AvailableCount != 7 {
		t.Fatalf("insufficient variant stock: %+v", stock)
	}
	if got := consumedStockIDs(t, srv, purchase.Product.ID); !reflect.DeepEqual(got, wantIDs) {
		t.Fatalf("failed request changed consumed IDs to %v", got)
	}

	undoPath := "/api/items/consumption-batches/" + batch.BatchID + "/undo"
	response = doReq(t, h, http.MethodPost, undoPath, nil, token)
	var undo struct {
		RestoredCount int `json:"restored_count"`
	}
	if response.Code != http.StatusOK || json.Unmarshal(response.Body.Bytes(), &undo) != nil || undo.RestoredCount != 3 {
		t.Fatalf("undo request: %d %s", response.Code, response.Body)
	}
	if remaining := consumedStockIDs(t, srv, purchase.Product.ID); len(remaining) != 0 {
		t.Fatalf("whole batch should be restored, still consumed %v", remaining)
	}
}

func TestConcurrentQuantityConsumptionAndUndoConflict(t *testing.T) {
	srv, h, token, _ := setupImageTestServer(t)
	categoryID, locationID := createTestCategoryAndLocation(t, h, token, "Food", "Shelf")
	response := doReq(t, h, http.MethodPost, "/api/workflows/purchase", map[string]any{
		"new_product": map[string]any{
			"name": "Apples", "category_id": categoryID, "default_location_id": locationID,
		},
		"quantity": 4, "label_print_mode": "none",
	}, token)
	var purchase struct{ Product Product }
	if response.Code != http.StatusCreated || json.Unmarshal(response.Body.Bytes(), &purchase) != nil {
		t.Fatalf("create stock: %d %s", response.Code, response.Body)
	}
	path := fmt.Sprintf("/api/products/%d/consume-quantity", purchase.Product.ID)
	start := make(chan struct{})
	results := make(chan *httptest.ResponseRecorder, 2)
	for range 2 {
		go func() {
			<-start
			results <- doReq(t, h, http.MethodPost, path, map[string]any{"quantity": 3}, token)
		}()
	}
	close(start)
	success, conflict := 0, 0
	var batchID string
	for range 2 {
		response := <-results
		switch response.Code {
		case http.StatusOK:
			success++
			batchID = readQuantityTestResult(t, response, http.StatusOK).BatchID
		case http.StatusConflict:
			conflict++
			if stock := readQuantityTestResult(t, response, http.StatusConflict); stock.AvailableCount != 1 {
				t.Fatalf("concurrent available stock: %+v", stock)
			}
		default:
			t.Fatalf("unexpected response: %d %s", response.Code, response.Body)
		}
	}
	if success != 1 || conflict != 1 {
		t.Fatalf("want one success and one conflict, got %d and %d", success, conflict)
	}
	ids := consumedStockIDs(t, srv, purchase.Product.ID)
	if len(ids) != 3 {
		t.Fatalf("expected exactly three units consumed, got %v", ids)
	}

	// An individual restore and re-consume must invalidate the old batch rather
	// than cause undo to restore the other two members on their own.
	itemPath := fmt.Sprintf("/api/items/%d", ids[0])
	response = doReq(t, h, http.MethodPatch, itemPath, map[string]any{"consumed_on_date": nil}, token)
	if response.Code != http.StatusOK {
		t.Fatalf("restore one item: %d %s", response.Code, response.Body)
	}
	response = doReq(t, h, http.MethodPost, itemPath+"/consume", nil, token)
	if response.Code != http.StatusOK {
		t.Fatalf("re-consume one item: %d %s", response.Code, response.Body)
	}
	response = doReq(t, h, http.MethodPost, "/api/items/consumption-batches/"+batchID+"/undo", nil, token)
	if response.Code != http.StatusConflict {
		t.Fatalf("undo stale batch: %d %s", response.Code, response.Body)
	}
	if got := consumedStockIDs(t, srv, purchase.Product.ID); !reflect.DeepEqual(got, ids) {
		t.Fatalf("failed undo partially changed stock: got %v, want %v", got, ids)
	}
}

func readQuantityTestResult(t *testing.T, response *httptest.ResponseRecorder, status int) quantityTestResult {
	t.Helper()
	var result quantityTestResult
	if response.Code != status || json.Unmarshal(response.Body.Bytes(), &result) != nil {
		t.Fatalf("quantity request: %d %s", response.Code, response.Body)
	}
	return result
}

func consumedStockIDs(t *testing.T, srv *Server, productID int64) []int64 {
	t.Helper()
	rows, err := srv.DB.Query("SELECT id FROM items WHERE product_id = ? AND consumed_on_date IS NOT NULL ORDER BY id", productID)
	if err != nil {
		t.Fatal(err)
	}
	defer rows.Close()
	var ids []int64
	for rows.Next() {
		var id int64
		if err := rows.Scan(&id); err != nil {
			t.Fatal(err)
		}
		ids = append(ids, id)
	}
	if err := rows.Err(); err != nil {
		t.Fatal(err)
	}
	return ids
}
