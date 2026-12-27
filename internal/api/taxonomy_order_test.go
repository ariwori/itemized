package api

import (
	"encoding/json"
	"fmt"
	"net/http"
	"reflect"
	"testing"
)

func TestTaxonomySiblingOrder(t *testing.T) {
	for _, kind := range []string{"categories", "locations"} {
		t.Run(kind, func(t *testing.T) {
			_, h, tok := setupBulkProductsTest(t)
			path := "/api/" + kind
			singular := map[string]string{"categories": "category", "locations": "location"}[kind]
			type node struct {
				ID        int64  `json:"id"`
				ParentID  *int64 `json:"parent_id"`
				SortOrder *int   `json:"sort_order"`
			}
			create := func(name string, parent any) int64 {
				t.Helper()
				rec := doReq(t, h, http.MethodPost, path, map[string]any{"name": name, "parent_id": parent}, tok)
				if rec.Code != http.StatusCreated {
					t.Fatalf("create: %d %s", rec.Code, rec.Body.String())
				}
				var result map[string]node
				if err := json.Unmarshal(rec.Body.Bytes(), &result); err != nil {
					t.Fatal(err)
				}
				return result[singular].ID
			}
			read := func() []node {
				t.Helper()
				rec := doReq(t, h, http.MethodGet, path, nil, tok)
				if rec.Code != http.StatusOK {
					t.Fatalf("list: %d %s", rec.Code, rec.Body.String())
				}
				var result map[string][]node
				if err := json.Unmarshal(rec.Body.Bytes(), &result); err != nil {
					t.Fatal(err)
				}
				return result[kind]
			}
			assertGroup := func(parent *int64, expected []int64) {
				t.Helper()
				var actual []int64
				for _, n := range read() {
					if reflect.DeepEqual(parent, n.ParentID) {
						actual = append(actual, n.ID)
					}
				}
				if !reflect.DeepEqual(actual, expected) {
					t.Fatalf("group: got %v, want %v", actual, expected)
				}
			}
			reorder := func(parent any, ids []int64, expected int) {
				t.Helper()
				rec := doReq(t, h, http.MethodPut, path+"/reorder", map[string]any{"parent_id": parent, "ordered_ids": ids}, tok)
				if rec.Code != expected {
					t.Fatalf("reorder: got %d, want %d: %s", rec.Code, expected, rec.Body.String())
				}
			}
			a := create("A", nil)
			b := create("B", nil)
			x := create("X", a)
			y := create("Y", a)
			z := create("Z", b)
			assertGroup(nil, []int64{a, b})
			assertGroup(&a, []int64{x, y})

			reorder(nil, []int64{b, a}, http.StatusOK)
			reorder(a, []int64{y, x}, http.StatusOK)
			assertGroup(nil, []int64{b, a})
			assertGroup(&a, []int64{y, x})
			assertGroup(&b, []int64{z})
			for _, n := range read() {
				if n.ID == b || n.ID == y {
					if n.SortOrder == nil || *n.SortOrder != 0 {
						t.Fatalf("expected rank zero for %d: %+v", n.ID, n)
					}
				}
			}

			reorder(a, []int64{x, x}, http.StatusUnprocessableEntity)
			reorder(a, []int64{x}, http.StatusConflict)
			reorder(a, []int64{x, z}, http.StatusConflict)
			reorder(int64(999999), []int64{}, http.StatusConflict)
			assertGroup(&a, []int64{y, x})
			rec := doReq(t, h, http.MethodPut, path+"/reorder", map[string]any{"ordered_ids": []int64{a, b}}, "")
			if rec.Code != http.StatusUnauthorized {
				t.Fatalf("unauthenticated reorder: %d", rec.Code)
			}

			// New siblings append after custom-ranked nodes, even if their names sort earlier.
			c := create("0", nil)
			assertGroup(nil, []int64{b, a, c})
			rec = doReq(t, h, http.MethodPatch, fmt.Sprintf("%s/%d", path, y), map[string]any{"name": "Y", "parent_id": b}, tok)
			if rec.Code != http.StatusOK {
				t.Fatalf("reparent: %d %s", rec.Code, rec.Body.String())
			}
			for _, n := range read() {
				if n.ID == y && (n.SortOrder != nil || n.ParentID == nil || *n.ParentID != b) {
					t.Fatalf("reparent must reset rank: %+v", n)
				}
			}
			rec = doReq(t, h, http.MethodDelete, fmt.Sprintf("%s/%d", path, a), nil, tok)
			if rec.Code != http.StatusOK && rec.Code != http.StatusNoContent {
				t.Fatalf("delete: %d %s", rec.Code, rec.Body.String())
			}
			for _, n := range read() {
				if n.ID == x && (n.SortOrder != nil || n.ParentID != nil) {
					t.Fatalf("deleting parent must reset rank: %+v", n)
				}
			}
		})
	}
}
