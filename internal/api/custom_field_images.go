package api

import (
	"bytes"
	"context"
	"database/sql"
	"errors"
	"fmt"
	"io"
	"log"
	"net/http"
	"strings"
	"time"

	"itemized/internal/auth"
	"itemized/internal/db"
	"itemized/internal/media"
)

const (
	customFieldImageBodyOverhead = 1 << 20 // multipart framing allowance
	orphanMediaGrace             = 24 * time.Hour
)

func (s *Server) mediaMaxFileSize() int64 {
	if s.MediaMaxFileSize <= 0 {
		return media.DefaultMaxFileSize
	}
	return s.MediaMaxFileSize
}

func (s *Server) handleUploadCustomFieldImage(w http.ResponseWriter, r *http.Request) {
	s.handleUploadImage(w, r, false)
}

func (s *Server) handleUploadProductCover(w http.ResponseWriter, r *http.Request) {
	s.handleUploadImage(w, r, true)
}

func (s *Server) handleUploadImage(w http.ResponseWriter, r *http.Request, cover bool) {
	if s.DemoMode {
		writeError(w, http.StatusForbidden, "disabled in demo mode")
		return
	}
	if s.MediaStore == nil {
		writeError(w, http.StatusServiceUnavailable, "media storage is not configured")
		return
	}
	maxSize := s.mediaMaxFileSize()
	r.Body = http.MaxBytesReader(w, r.Body, maxSize+customFieldImageBodyOverhead)
	if err := r.ParseMultipartForm(maxSize); err != nil {
		var maxErr *http.MaxBytesError
		if errors.As(err, &maxErr) {
			writeError(w, http.StatusRequestEntityTooLarge, fmt.Sprintf("image exceeds maximum size of %d bytes", maxSize))
			return
		}
		writeError(w, http.StatusBadRequest, "invalid image upload")
		return
	}
	if r.MultipartForm != nil {
		defer r.MultipartForm.RemoveAll()
	}

	data := s.readImageUpload(w, r, cover, maxSize)
	if data == nil {
		return
	}

	mimeType := receiptImageMIME(data)
	switch mimeType {
	case "image/jpeg", "image/png", "image/webp":
	default:
		writeError(w, http.StatusUnprocessableEntity, "unsupported image type")
		return
	}

	var thumbnail []byte
	if cover {
		var err error
		thumbnail, err = makeCoverThumbnail(data)
		if err != nil {
			writeError(w, http.StatusUnprocessableEntity, err.Error())
			return
		}
	}

	id, size, err := s.storeImage(r.Context(), mimeType, data, thumbnail)
	if err != nil {
		writeInternalError(w, "store uploaded image", err)
		return
	}

	writeJSON(w, http.StatusCreated, map[string]any{
		"image": map[string]any{
			"id":         id,
			"mime_type":  mimeType,
			"size_bytes": size,
		},
	})
}

func (s *Server) readImageUpload(w http.ResponseWriter, r *http.Request, cover bool, maxSize int64) []byte {
	if sourceID := r.PostForm.Get("source_image_id"); cover && sourceID != "" {
		return s.readProductCoverSource(w, r, sourceID, maxSize)
	}
	file, _, err := r.FormFile("file")
	if err != nil {
		writeError(w, http.StatusBadRequest, "file is required")
		return nil
	}
	defer file.Close()
	data, err := io.ReadAll(io.LimitReader(file, maxSize+1))
	if err != nil {
		writeError(w, http.StatusBadRequest, "invalid image upload")
		return nil
	}
	if len(data) == 0 {
		writeError(w, http.StatusUnprocessableEntity, "empty image")
		return nil
	}
	if int64(len(data)) > maxSize {
		writeError(w, http.StatusUnprocessableEntity, fmt.Sprintf("image exceeds maximum size of %d bytes", maxSize))
		return nil
	}

	return data
}

func (s *Server) storeImage(ctx context.Context, mimeType string, data, thumbnail []byte) (string, int64, error) {
	id, err := media.NewID()
	if err != nil {
		return "", 0, err
	}
	var thumbID *string
	if thumbnail != nil {
		generatedThumbID, err := media.NewID()
		if err != nil {
			return "", 0, err
		}
		thumbID = &generatedThumbID
	}

	size, err := s.MediaStore.Put(ctx, id, bytes.NewReader(data))
	if err != nil {
		return "", 0, err
	}
	if thumbID != nil {
		if _, err := s.MediaStore.Put(ctx, *thumbID, bytes.NewReader(thumbnail)); err != nil {
			s.deleteImageBlobs(context.WithoutCancel(ctx), id, thumbID)
			return "", 0, err
		}
	}
	_, err = s.DB.ExecContext(ctx, `
		INSERT INTO custom_field_images (id, mime_type, size_bytes, created_at, thumbnail_id)
		VALUES (?, ?, ?, ?, ?)
	`, id, mimeType, size, db.NowUTC(), thumbID)
	if err != nil {
		s.deleteImageBlobs(context.WithoutCancel(ctx), id, thumbID)
		return "", 0, err
	}
	return id, size, nil
}

const imageSensitiveSQL = `EXISTS (
	SELECT 1 FROM product_custom_field_values v
	JOIN category_custom_fields f ON f.id = v.field_id
	WHERE v.value_image_id = img.id AND f.sensitive = 1
	UNION ALL
	SELECT 1 FROM variant_custom_field_values v
	JOIN category_custom_fields f ON f.id = v.field_id
	WHERE v.value_image_id = img.id AND f.sensitive = 1
	UNION ALL
	SELECT 1 FROM item_custom_field_values v
	JOIN category_custom_fields f ON f.id = v.field_id
	WHERE v.value_image_id = img.id AND f.sensitive = 1
)`

func (s *Server) handleGetCustomFieldImage(w http.ResponseWriter, r *http.Request) {
	id := strings.TrimSpace(r.PathValue("id"))
	if !media.IsValidID(id) {
		writeError(w, http.StatusNotFound, "image not found")
		return
	}
	if s.MediaStore == nil {
		writeError(w, http.StatusServiceUnavailable, "media storage is not configured")
		return
	}
	ctx := r.Context()
	var mimeType string
	var sizeBytes int64
	var thumbnailID *string
	var sensitive int
	err := s.DB.QueryRowContext(ctx, `
		SELECT img.mime_type, img.size_bytes, img.thumbnail_id, `+imageSensitiveSQL+`
		FROM custom_field_images img WHERE img.id = ?
	`, id).Scan(&mimeType, &sizeBytes, &thumbnailID, &sensitive)
	if errors.Is(err, sql.ErrNoRows) {
		writeError(w, http.StatusNotFound, "image not found")
		return
	}
	if err != nil {
		writeInternalError(w, "load custom field image metadata", err)
		return
	}

	if sensitive != 0 && auth.IsAPITokenAuth(ctx) {
		writeError(w, http.StatusForbidden, "personal api tokens cannot access sensitive images")
		return
	}

	if r.URL.Query().Get("thumbnail") == "1" {
		if thumbnailID == nil {
			writeError(w, http.StatusNotFound, "image not found")
			return
		}
		id, mimeType, sizeBytes = *thumbnailID, "image/jpeg", -1
	}

	if sensitive != 0 {
		w.Header().Set("Cache-Control", "private, no-store")
	}
	s.streamImage(w, r, id, mimeType, sizeBytes)
}

func (s *Server) streamImage(w http.ResponseWriter, r *http.Request, id, mimeType string, sizeBytes int64) {
	rc, err := s.MediaStore.Open(r.Context(), id)
	if errors.Is(err, media.ErrNotFound) {
		log.Printf("custom field image %s metadata exists but blob is missing", id)
		writeError(w, http.StatusNotFound, "image not found")
		return
	}
	if err != nil {
		writeInternalError(w, "open custom field image", err)
		return
	}
	defer rc.Close()

	if w.Header().Get("Cache-Control") == "" {
		w.Header().Set("Cache-Control", "private, max-age=86400, immutable")
	}
	w.Header().Set("Content-Type", mimeType)
	w.Header().Set("X-Content-Type-Options", "nosniff")
	w.Header().Set("Content-Security-Policy", "default-src 'none'")
	if sizeBytes >= 0 {
		w.Header().Set("Content-Length", fmt.Sprintf("%d", sizeBytes))
	}
	w.WriteHeader(http.StatusOK)
	if _, err := io.Copy(w, rc); err != nil {
		log.Printf("stream custom field image %s: %v", id, err)
	}
}

const imageUnreferencedSQL = `
	NOT EXISTS (SELECT 1 FROM product_custom_field_values WHERE value_image_id = custom_field_images.id)
	AND NOT EXISTS (SELECT 1 FROM variant_custom_field_values WHERE value_image_id = custom_field_images.id)
	AND NOT EXISTS (SELECT 1 FROM item_custom_field_values WHERE value_image_id = custom_field_images.id)
	AND NOT EXISTS (SELECT 1 FROM products WHERE cover_image_id = custom_field_images.id)
`

func uniqueStrings(in []string) []string {
	seen := make(map[string]bool, len(in))
	out := make([]string, 0, len(in))
	for _, v := range in {
		if v == "" || seen[v] {
			continue
		}
		seen[v] = true
		out = append(out, v)
	}
	return out
}

// cleanupUnreferencedImageIDs removes metadata rows and blobs for the given
// candidate IDs when no value row references them any longer.
func (s *Server) cleanupUnreferencedImageIDs(ctx context.Context, candidates []string) {
	for _, id := range uniqueStrings(candidates) {
		if !media.IsValidID(id) {
			continue
		}
		if err := s.deleteUnreferencedImage(ctx, id); err != nil {
			log.Printf("cleanup media %s metadata: %v", id, err)
		}
	}
}

func (s *Server) deleteUnreferencedImage(ctx context.Context, id string) error {
	var thumbnailID *string
	err := s.DB.QueryRowContext(ctx, `
		DELETE FROM custom_field_images WHERE id = ? AND `+imageUnreferencedSQL+`
		RETURNING thumbnail_id
	`, id).Scan(&thumbnailID)
	if errors.Is(err, sql.ErrNoRows) {
		return nil
	}
	if err != nil {
		return err
	}
	s.deleteImageBlobs(ctx, id, thumbnailID)
	return nil
}

func (s *Server) deleteImageBlobs(ctx context.Context, id string, thumbnailID *string) {
	if s.MediaStore == nil {
		return
	}
	if err := s.MediaStore.Delete(ctx, id); err != nil {
		log.Printf("cleanup media %s blob: %v", id, err)
	}
	if thumbnailID != nil {
		if err := s.MediaStore.Delete(ctx, *thumbnailID); err != nil {
			log.Printf("cleanup media %s thumbnail: %v", id, err)
		}
	}
}

// CleanupOrphanMedia deletes unreferenced image metadata rows and blobs older
// than grace, protecting recently staged uploads that have not been attached
// to an inventory value yet.
func (s *Server) CleanupOrphanMedia(ctx context.Context, grace time.Duration) error {
	cutoff := time.Now().UTC().Add(-grace).Format(time.RFC3339)
	rows, err := s.DB.QueryContext(ctx, `
		SELECT id FROM custom_field_images
		WHERE created_at <= ? AND `+imageUnreferencedSQL, cutoff)
	if err != nil {
		return err
	}
	var ids []string
	for rows.Next() {
		var id string
		if err := rows.Scan(&id); err != nil {
			rows.Close()
			return err
		}
		ids = append(ids, id)
	}
	if err := rows.Err(); err != nil {
		rows.Close()
		return err
	}
	rows.Close()

	for _, id := range ids {
		if err := s.deleteUnreferencedImage(ctx, id); err != nil {
			return err
		}
	}

	if disk, ok := s.MediaStore.(*media.DiskStore); ok {
		known := make(map[string]bool)
		knownRows, err := s.DB.QueryContext(ctx, `
			SELECT id FROM custom_field_images
			UNION ALL
			SELECT thumbnail_id FROM custom_field_images WHERE thumbnail_id IS NOT NULL
		`)
		if err != nil {
			return err
		}
		for knownRows.Next() {
			var id string
			if err := knownRows.Scan(&id); err != nil {
				knownRows.Close()
				return err
			}
			known[id] = true
		}
		knownRows.Close()
		if err := knownRows.Err(); err != nil {
			return err
		}

		if _, err := disk.SweepUnknown(known, grace); err != nil {
			log.Printf("orphan cleanup unknown media files: %v", err)
		}
	}
	return nil
}

// imageIDsForDeleteCandidates collects currently referenced image IDs that may
// become unreferenced after deleting rows from table.
func (s *Server) imageIDsForDeleteCandidates(ctx context.Context, q sqlQuerier, table, idCol string, ids []int64) ([]string, error) {
	if len(ids) == 0 {
		return nil, nil
	}
	args := int64sToAny(ids)
	rows, err := q.QueryContext(ctx, `
		SELECT DISTINCT value_image_id FROM `+table+`
		WHERE `+idCol+` IN (`+sqlPlaceholders(len(ids))+`)
		  AND value_image_id IS NOT NULL
	`, args...)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var out []string
	for rows.Next() {
		var id string
		if err := rows.Scan(&id); err != nil {
			return nil, err
		}
		out = append(out, id)
	}
	return out, rows.Err()
}

func (s *Server) imageIDCandidatesForProductDelete(ctx context.Context, productID int64) ([]string, error) {
	var out []string
	ids, err := s.imageIDsForDeleteCandidates(ctx, s.DB, "product_custom_field_values", "product_id", []int64{productID})
	if err != nil {
		return nil, err
	}
	out = append(out, ids...)

	rows, err := s.DB.QueryContext(ctx, `
		SELECT DISTINCT value_image_id FROM variant_custom_field_values
		WHERE variant_id IN (SELECT id FROM variants WHERE product_id = ?) AND value_image_id IS NOT NULL
	`, productID)
	if err != nil {
		return nil, err
	}
	for rows.Next() {
		var id string
		if err := rows.Scan(&id); err != nil {
			rows.Close()
			return nil, err
		}
		out = append(out, id)
	}
	if err := rows.Err(); err != nil {
		rows.Close()
		return nil, err
	}
	rows.Close()

	rows, err = s.DB.QueryContext(ctx, `
		SELECT DISTINCT value_image_id FROM item_custom_field_values
		WHERE item_id IN (SELECT id FROM items WHERE product_id = ?) AND value_image_id IS NOT NULL
	`, productID)
	if err != nil {
		return nil, err
	}
	for rows.Next() {
		var id string
		if err := rows.Scan(&id); err != nil {
			rows.Close()
			return nil, err
		}
		out = append(out, id)
	}
	if err := rows.Err(); err != nil {
		rows.Close()
		return nil, err
	}
	rows.Close()
	return out, nil
}

func (s *Server) imageIDCandidatesForCategoryFieldDelete(ctx context.Context, catID, fieldID int64) ([]string, error) {
	rows, err := s.DB.QueryContext(ctx, `
		SELECT DISTINCT value_image_id FROM (
			SELECT value_image_id FROM product_custom_field_values WHERE field_id = ? AND value_image_id IS NOT NULL
			UNION ALL
			SELECT value_image_id FROM variant_custom_field_values WHERE field_id = ? AND value_image_id IS NOT NULL
			UNION ALL
			SELECT value_image_id FROM item_custom_field_values WHERE field_id = ? AND value_image_id IS NOT NULL
		)
	`, fieldID, fieldID, fieldID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var out []string
	for rows.Next() {
		var id string
		if err := rows.Scan(&id); err != nil {
			return nil, err
		}
		out = append(out, id)
	}
	return out, rows.Err()
}

func (s *Server) imageIDCandidatesForCategoryDelete(ctx context.Context, catID int64) ([]string, error) {
	rows, err := s.DB.QueryContext(ctx, `
		SELECT DISTINCT value_image_id FROM (
			SELECT v.value_image_id FROM product_custom_field_values v
			JOIN category_custom_fields f ON f.id = v.field_id
			WHERE f.category_id = ? AND v.value_image_id IS NOT NULL
			UNION ALL
			SELECT v.value_image_id FROM variant_custom_field_values v
			JOIN category_custom_fields f ON f.id = v.field_id
			WHERE f.category_id = ? AND v.value_image_id IS NOT NULL
			UNION ALL
			SELECT v.value_image_id FROM item_custom_field_values v
			JOIN category_custom_fields f ON f.id = v.field_id
			WHERE f.category_id = ? AND v.value_image_id IS NOT NULL
		)
	`, catID, catID, catID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var out []string
	for rows.Next() {
		var id string
		if err := rows.Scan(&id); err != nil {
			return nil, err
		}
		out = append(out, id)
	}
	return out, rows.Err()
}
