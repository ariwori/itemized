package api

import (
	"crypto/rand"
	"database/sql"
	"errors"
	"fmt"
	"net/http"
	"strings"

	"itemized/internal/db"
	"itemized/internal/domain"
)

func (s *Server) handleConsumeProductQuantity(w http.ResponseWriter, r *http.Request) {
	productID, err := parseIDParam(r, "id")
	if err != nil || productID <= 0 {
		writeError(w, http.StatusBadRequest, "invalid product id")
		return
	}

	var req struct {
		Quantity   int    `json:"quantity"`
		VariantID  *int64 `json:"variant_id"`
		LocationID *int64 `json:"location_id"`
		Reason     string `json:"reason"`
	}
	if !decodeJSON(w, r, &req) {
		return
	}
	if req.Quantity < 1 {
		writeError(w, http.StatusUnprocessableEntity, "quantity must be a positive integer")
		return
	}
	reason := strings.TrimSpace(req.Reason)
	switch reason {
	case "":
		reason = "used"
	case "used", "spoiled":
	default:
		writeError(w, http.StatusUnprocessableEntity, "invalid reason")
		return
	}

	ctx := r.Context()
	tx, err := s.DB.BeginTx(ctx, nil)
	if err != nil {
		writeInternalError(w, "consume quantity begin transaction", err)
		return
	}
	defer tx.Rollback()

	var variantValid, locationValid bool
	err = tx.QueryRowContext(ctx, `
		SELECT ? IS NULL OR EXISTS (
			SELECT 1 FROM variants WHERE id = ? AND product_id = p.id
		), ? IS NULL OR EXISTS (
			SELECT 1 FROM locations WHERE id = ?
		) FROM products p WHERE p.id = ?
	`, req.VariantID, req.VariantID, req.LocationID, req.LocationID, productID).Scan(&variantValid, &locationValid)
	if errors.Is(err, sql.ErrNoRows) {
		writeError(w, http.StatusNotFound, "product not found")
		return
	}
	if err != nil {
		writeInternalError(w, "consume quantity validate product", err)
		return
	}
	if !variantValid {
		writeError(w, http.StatusUnprocessableEntity, "variant does not belong to product")
		return
	}
	if !locationValid {
		writeError(w, http.StatusUnprocessableEntity, "location not found")
		return
	}

	const eligible = `i.product_id = ? AND i.consumed_on_date IS NULL
		AND (? IS NULL OR i.variant_id = ?) AND (? IS NULL OR i.location_id = ?)`
	scopeArgs := []any{productID, req.VariantID, req.VariantID, req.LocationID, req.LocationID}
	var available int
	if err := tx.QueryRowContext(ctx, `SELECT COUNT(*) FROM items i WHERE `+eligible, scopeArgs...).Scan(&available); err != nil {
		writeInternalError(w, "consume quantity count stock", err)
		return
	}
	if req.Quantity > available {
		writeJSON(w, http.StatusConflict, map[string]any{
			"error":           "insufficient in-stock items",
			"available_count": available,
		})
		return
	}

	batchID := rand.Text()
	today := todayUTC().Format(domain.DateLayout)
	updateArgs := append([]any{today, reason, db.NowUTC(), batchID, req.Quantity}, scopeArgs...)
	updateArgs = append(updateArgs, req.Quantity)
	result, err := tx.ExecContext(ctx, `
		UPDATE items
		SET consumed_on_date = ?, consumed_reason = ?, updated_at = ?,
		    consumption_batch_id = ?, consumption_batch_size = ?
		WHERE id IN (
			SELECT i.id FROM items i JOIN products p ON p.id = i.product_id
			WHERE `+eligible+`
			ORDER BY CASE WHEN p.disable_due_date = 0 THEN NULLIF(i.due_on_date, '') END IS NULL,
			         CASE WHEN p.disable_due_date = 0 THEN NULLIF(i.due_on_date, '') END,
			         i.created_at, i.id
			LIMIT ?
		)
	`, updateArgs...)
	if err != nil {
		writeInternalError(w, "consume quantity update stock", err)
		return
	}
	if count, err := result.RowsAffected(); err != nil || count != int64(req.Quantity) {
		writeInternalError(w, "consume quantity verify update", fmt.Errorf("updated %d of %d items: %v", count, req.Quantity, err))
		return
	}
	if err := tx.Commit(); err != nil {
		writeInternalError(w, "consume quantity commit", err)
		return
	}
	s.publishInventoryChanged()
	s.publishShoppingChanged("shopping_updated")
	writeJSON(w, http.StatusOK, map[string]any{
		"batch_id":        batchID,
		"consumed_count":  req.Quantity,
		"available_count": available - req.Quantity,
	})
}

func (s *Server) handleUndoConsumptionBatch(w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	batchID := r.PathValue("batchID")
	tx, err := s.DB.BeginTx(ctx, nil)
	if err != nil {
		writeInternalError(w, "undo consumption begin transaction", err)
		return
	}
	defer tx.Rollback()

	var count, expected int
	if err := tx.QueryRowContext(ctx, `
		SELECT COUNT(*), COALESCE(MAX(consumption_batch_size), 0)
		FROM items WHERE consumption_batch_id = ? AND consumed_on_date IS NOT NULL
	`, batchID).Scan(&count, &expected); err != nil {
		writeInternalError(w, "undo consumption validate batch", err)
		return
	}
	if count == 0 || count != expected {
		writeError(w, http.StatusConflict, "the consumption batch has already changed")
		return
	}

	result, err := tx.ExecContext(ctx, `
		UPDATE items SET consumed_on_date = NULL, consumed_reason = NULL, updated_at = ?,
		    consumption_batch_id = NULL, consumption_batch_size = NULL
		WHERE consumption_batch_id = ? AND consumed_on_date IS NOT NULL
	`, db.NowUTC(), batchID)
	if err != nil {
		writeInternalError(w, "undo consumption restore stock", err)
		return
	}
	if restored, err := result.RowsAffected(); err != nil || restored != int64(expected) {
		writeInternalError(w, "undo consumption verify restore", fmt.Errorf("restored %d of %d items: %v", restored, expected, err))
		return
	}
	if err := tx.Commit(); err != nil {
		writeInternalError(w, "undo consumption commit", err)
		return
	}
	s.publishInventoryChanged()
	s.publishShoppingChanged("shopping_updated")
	writeJSON(w, http.StatusOK, map[string]int{"restored_count": count})
}
