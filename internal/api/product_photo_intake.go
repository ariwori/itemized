package api

import (
	"database/sql"
	"log"
	"net/http"
)

func (s *Server) handleRecognizeProductPhotos(w http.ResponseWriter, r *http.Request) {
	cfg := s.llmConfig(r.Context())
	if s.DemoMode {
		writeError(w, http.StatusForbidden, "disabled in demo mode")
		return
	}
	if !cfg.ReceiptEnabled() {
		writeError(w, http.StatusBadRequest, "a vision model is not configured")
		return
	}
	images := readVisionPhotos(w, r, "product photo")
	if images == nil {
		return
	}
	suggestion, err := s.LLM.ReadProductPhotos(r.Context(), cfg, images)
	if err != nil {
		log.Printf("product photo recognition: %v", err)
		writeError(w, http.StatusBadGateway, "product photo recognition failed")
		return
	}
	writeJSON(w, http.StatusOK, suggestion)
}

type packagedShelfLife struct {
	Value int    `json:"value"`
	Unit  string `json:"unit"`
}

func (s *packagedShelfLife) valid() bool {
	if s == nil {
		return true
	}
	switch s.Unit {
	case "days", "weeks", "months", "years":
		return s.Value >= 1 && s.Value <= 36600
	default:
		return false
	}
}

func (s *packagedShelfLife) columns() (value, unit any) {
	if s == nil {
		return nil, nil
	}
	return s.Value, s.Unit
}

func buildShelfLife(value sql.NullInt64, unit sql.NullString) *packagedShelfLife {
	if !value.Valid || !unit.Valid {
		return nil
	}
	return &packagedShelfLife{Value: int(value.Int64), Unit: unit.String}
}
