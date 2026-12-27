package api

import (
	"bytes"
	"context"
	"database/sql"
	"encoding/json"
	"errors"
	"image"
	"image/color"
	"image/jpeg"
	_ "image/png"
	"io"
	"net/http"

	"golang.org/x/image/draw"
	_ "golang.org/x/image/webp"

	"itemized/internal/media"
)

const (
	coverThumbnailMaxEdge = 160
	coverMaxPixels        = 16_000_000
)

func makeCoverThumbnail(data []byte) ([]byte, error) {
	config, _, err := image.DecodeConfig(bytes.NewReader(data))
	if err != nil || config.Width <= 0 || config.Height <= 0 {
		return nil, errors.New("invalid image")
	}
	if config.Width > coverMaxPixels/config.Height {
		return nil, errors.New("image dimensions are too large")
	}
	src, _, err := image.Decode(bytes.NewReader(data))
	if err != nil {
		return nil, errors.New("invalid image")
	}

	width, height := config.Width, config.Height
	if edge := max(width, height); edge > coverThumbnailMaxEdge {
		width = max(1, width*coverThumbnailMaxEdge/edge)
		height = max(1, height*coverThumbnailMaxEdge/edge)
	}
	dst := image.NewRGBA(image.Rect(0, 0, width, height))
	draw.Draw(dst, dst.Bounds(), image.NewUniform(color.White), image.Point{}, draw.Src)
	draw.ApproxBiLinear.Scale(dst, dst.Bounds(), src, src.Bounds(), draw.Over, nil)
	var out bytes.Buffer
	if err := jpeg.Encode(&out, dst, &jpeg.Options{Quality: 82}); err != nil {
		return nil, err
	}
	return out.Bytes(), nil
}

func (s *Server) readProductCoverSource(w http.ResponseWriter, r *http.Request, id string, maxSize int64) []byte {
	ctx := r.Context()
	var eligible int
	err := s.DB.QueryRowContext(ctx, `
		SELECT EXISTS (
			SELECT 1 FROM custom_field_images img
			JOIN product_custom_field_values v ON v.value_image_id = img.id
			JOIN category_custom_fields f ON f.id = v.field_id
			WHERE img.id = ? AND f.sensitive = 0 AND NOT `+imageSensitiveSQL+`
		)
	`, id).Scan(&eligible)
	if err != nil {
		writeInternalError(w, "check cover photo source", err)
		return nil
	}
	if eligible == 0 {
		writeError(w, http.StatusUnprocessableEntity, "select a non-sensitive product photo")
		return nil
	}
	rc, err := s.MediaStore.Open(ctx, id)
	if errors.Is(err, media.ErrNotFound) {
		writeError(w, http.StatusNotFound, "image not found")
		return nil
	}
	if err != nil {
		writeInternalError(w, "open cover photo source", err)
		return nil
	}
	defer rc.Close()
	data, err := io.ReadAll(io.LimitReader(rc, maxSize+1))
	if err != nil {
		writeInternalError(w, "read cover photo source", err)
		return nil
	}
	if int64(len(data)) > maxSize {
		writeError(w, http.StatusUnprocessableEntity, "image exceeds maximum upload size")
		return nil
	}
	return data
}

var errInvalidProductCover = errors.New("cover_image_id must reference an uploaded product cover or be null")

// updateProductCoverTx preserves the current cover when the field is omitted.
// The caller holds the write transaction for the product change.
func updateProductCoverTx(ctx context.Context, tx *sql.Tx, productID int64, value json.RawMessage) (string, error) {
	if value == nil {
		return "", nil
	}
	var id *string
	if err := json.Unmarshal(value, &id); err != nil {
		return "", errInvalidProductCover
	}
	if id != nil {
		if !media.IsValidID(*id) {
			return "", errInvalidProductCover
		}
		var exists int
		if err := tx.QueryRowContext(ctx, `
			SELECT EXISTS (SELECT 1 FROM custom_field_images WHERE id = ? AND thumbnail_id IS NOT NULL)
		`, *id).Scan(&exists); err != nil {
			return "", err
		}
		if exists == 0 {
			return "", errInvalidProductCover
		}
	}
	var previous sql.NullString
	if err := tx.QueryRowContext(ctx, `SELECT cover_image_id FROM products WHERE id = ?`, productID).Scan(&previous); err != nil {
		return "", err
	}
	_, err := tx.ExecContext(ctx, `UPDATE products SET cover_image_id = ? WHERE id = ?`, id, productID)
	return previous.String, err
}

func writeProductCoverError(w http.ResponseWriter, err error) {
	if errors.Is(err, errInvalidProductCover) {
		writeError(w, http.StatusUnprocessableEntity, err.Error())
		return
	}
	writeInternalError(w, "update product cover", err)
}
