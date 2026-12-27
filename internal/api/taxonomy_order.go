package api

import (
	"net/http"

	"itemized/internal/db"
)

func (s *Server) handleReorderCategories(w http.ResponseWriter, r *http.Request) {
	s.handleReorderTaxonomy(w, r, "categories")
}

func (s *Server) handleReorderLocations(w http.ResponseWriter, r *http.Request) {
	s.handleReorderTaxonomy(w, r, "locations")
}

// table is one of the two fixed table names supplied by the routes above.
func (s *Server) handleReorderTaxonomy(w http.ResponseWriter, r *http.Request, table string) {
	var req struct {
		ParentID   *int64  `json:"parent_id"`
		OrderedIDs []int64 `json:"ordered_ids"`
	}
	if !decodeJSON(w, r, &req) {
		return
	}
	if req.OrderedIDs == nil || (req.ParentID != nil && *req.ParentID <= 0) {
		writeError(w, http.StatusUnprocessableEntity, "ordered_ids and a valid parent_id (or null) are required")
		return
	}
	seen := make(map[int64]bool, len(req.OrderedIDs))
	for _, id := range req.OrderedIDs {
		if id <= 0 || seen[id] {
			writeError(w, http.StatusUnprocessableEntity, "ordered_ids must contain unique positive ids")
			return
		}
		seen[id] = true
	}

	ctx := r.Context()
	tx, err := s.DB.BeginTx(ctx, nil)
	if err != nil {
		writeInternalError(w, "reorder taxonomy begin", err)
		return
	}
	defer tx.Rollback()

	if req.ParentID != nil {
		var exists bool
		if err := tx.QueryRowContext(ctx, "SELECT EXISTS (SELECT 1 FROM "+table+" WHERE id = ?)", *req.ParentID).Scan(&exists); err != nil {
			writeInternalError(w, "reorder taxonomy parent", err)
			return
		}
		if !exists {
			writeError(w, http.StatusConflict, "parent no longer exists")
			return
		}
	}

	rows, err := tx.QueryContext(ctx, "SELECT id FROM "+table+" WHERE parent_id IS ?", req.ParentID)
	if err != nil {
		writeInternalError(w, "reorder taxonomy siblings", err)
		return
	}
	matches := true
	count := 0
	for rows.Next() {
		var id int64
		if err := rows.Scan(&id); err != nil {
			rows.Close()
			writeInternalError(w, "reorder taxonomy scan", err)
			return
		}
		count++
		if !seen[id] {
			matches = false
		}
	}
	err = rows.Err()
	rows.Close()
	if err != nil {
		writeInternalError(w, "reorder taxonomy rows", err)
		return
	}
	if !matches || count != len(req.OrderedIDs) {
		writeError(w, http.StatusConflict, "ordered_ids must match all current siblings of the parent")
		return
	}

	now := db.NowUTC()
	for rank, id := range req.OrderedIDs {
		if _, err := tx.ExecContext(ctx, "UPDATE "+table+" SET sort_order = ?, updated_at = ? WHERE id = ? AND sort_order IS NOT ?", rank, now, id, rank); err != nil {
			writeInternalError(w, "reorder taxonomy update", err)
			return
		}
	}
	if err := tx.Commit(); err != nil {
		writeInternalError(w, "reorder taxonomy commit", err)
		return
	}

	s.publishInventoryChanged()
	writeJSON(w, http.StatusOK, map[string]bool{"ok": true})
}
