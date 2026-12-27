package api

import (
	"context"
	"fmt"
	"net/http"

	"itemized/internal/domain"
)

type locationBoardCard struct {
	ProductID    int64   `json:"product_id"`
	ProductName  string  `json:"product_name"`
	CoverImageID *string `json:"cover_image_id,omitempty"`
	LocationID   int64   `json:"location_id"`
	LocationName string  `json:"location_name"`
	Quantity     int     `json:"quantity"`
	Unopened     int     `json:"unopened_count"`
	NextDueDate  *string `json:"next_due_on_date"`
	Status       string  `json:"status"`
}

func (s *Server) handleGetLocationBoard(w http.ResponseWriter, r *http.Request) {
	id, err := parseIDParam(r, "id")
	if err != nil || id <= 0 {
		writeError(w, http.StatusBadRequest, "invalid location id")
		return
	}
	scope := r.URL.Query().Get("scope")
	if scope != "" && scope != "direct" {
		writeError(w, http.StatusBadRequest, "invalid location scope")
		return
	}
	ctx := r.Context()
	_, locations, err := s.listAllLocations(ctx)
	if err != nil {
		writeInternalError(w, "location board load locations", err)
		return
	}
	location, ok := locations[id]
	if !ok {
		writeError(w, http.StatusNotFound, "location not found")
		return
	}
	cards, err := s.listLocationBoardCards(ctx, id, scope != "direct")
	if err != nil {
		writeInternalError(w, "location board load stock", err)
		return
	}
	for i := range cards {
		cards[i].LocationName = locations[cards[i].LocationID].HierarchyName
	}
	writeJSON(w, http.StatusOK, map[string]any{
		"location":    location,
		"cards":       cards,
		"footer_text": s.getSetting(ctx, "board_footer_text", "", ""),
	})
}

const locationBoardScopeSQL = `WITH RECURSIVE selected_locations(id) AS (
			SELECT id FROM locations WHERE id = ?
			UNION
			SELECT child.id FROM locations child
			JOIN selected_locations parent ON child.parent_id = parent.id
			WHERE ?
		)`

func (s *Server) listLocationBoardCards(ctx context.Context, id int64, includeChildren bool) ([]locationBoardCard, error) {
	rows, err := s.DB.QueryContext(ctx, locationBoardScopeSQL+`
		SELECT p.id, p.name, p.cover_image_id, i.location_id, COUNT(*),
		       SUM(CASE WHEN NULLIF(i.opened_on_date, '') IS NULL THEN 1 ELSE 0 END),
		       MIN(CASE WHEN p.disable_due_date = 0 THEN date(i.due_on_date) END) AS next_due
		FROM selected_locations l
		JOIN items i ON i.location_id = l.id
		JOIN products p ON p.id = i.product_id
		WHERE i.consumed_on_date IS NULL
		GROUP BY p.id, i.location_id
		ORDER BY next_due IS NULL, next_due, p.name COLLATE NOCASE, p.id, i.location_id
	`, id, includeChildren)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	cards := []locationBoardCard{}
	today := todayUTC()
	for rows.Next() {
		var card locationBoardCard
		if err := rows.Scan(&card.ProductID, &card.ProductName, &card.CoverImageID, &card.LocationID,
			&card.Quantity, &card.Unopened, &card.NextDueDate); err != nil {
			return nil, fmt.Errorf("scan stock: %w", err)
		}
		card.Status = "stock"
		if card.NextDueDate != nil {
			due, _ := domain.ParseDate(*card.NextDueDate)
			switch {
			case domain.IsOverdue(due, today):
				card.Status = "overdue"
			case domain.IsDueSoon(due, today, 7):
				card.Status = "due_soon"
			}
		}
		cards = append(cards, card)
	}
	return cards, rows.Err()
}
