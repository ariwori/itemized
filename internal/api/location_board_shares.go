package api

import (
	"crypto/rand"
	"database/sql"
	"encoding/base64"
	"errors"
	"mime"
	"net/http"
	"net/netip"
	"net/url"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/skip2/go-qrcode"

	"itemized/internal/auth"
	"itemized/internal/basepath"
	"itemized/internal/media"
)

type locationBoardShare struct {
	ID              int64  `json:"id"`
	LocationID      int64  `json:"location_id"`
	IncludeChildren bool   `json:"include_children"`
	SourceNetwork   string `json:"source_network"`
	ExpiresAt       *int64 `json:"expires_at"`
}

const (
	boardSharePrefix     = "board_"
	boardShareTokenBytes = 32
)

func ParseBoardTrustedProxies(raw string) ([]netip.Prefix, error) {
	if strings.TrimSpace(raw) == "" {
		return nil, nil
	}
	prefixes, err := ParseTrustedProxies(raw)
	if err != nil {
		return nil, errors.New("BOARD_TRUSTED_PROXIES must contain proxy IP addresses or CIDRs")
	}
	for _, prefix := range prefixes {
		if prefix.Bits() == 0 || prefix.Addr().Is4In6() {
			return nil, errors.New("BOARD_TRUSTED_PROXIES requires explicit IPv4 or IPv6 networks")
		}
	}
	return prefixes, nil
}

func (s *Server) boardProxyTrusted(address netip.Addr) bool {
	for _, prefix := range s.BoardTrustedProxies {
		if prefix.Contains(address) {
			return true
		}
	}
	return false
}

func (s *Server) boardRequestSource(r *http.Request) (netip.Addr, bool) {
	peer, err := netip.ParseAddr(stripPort(r.RemoteAddr))
	if err != nil {
		return netip.Addr{}, false
	}
	peer = peer.Unmap()
	if !s.boardProxyTrusted(peer) {
		if r.TLS == nil && (r.Header.Get("Forwarded") != "" || r.Header.Get("X-Forwarded-For") != "" ||
			r.Header.Get("X-Real-IP") != "" || r.Header.Get("X-Forwarded-Proto") != "") {
			return netip.Addr{}, false
		}
		return peer, r.TLS != nil
	}

	proto := strings.ToLower(strings.Join(r.Header.Values("X-Forwarded-Proto"), ","))
	if proto != "http" && proto != "https" {
		return netip.Addr{}, false
	}
	hops := strings.Split(strings.Join(r.Header.Values("X-Forwarded-For"), ","), ",")
	for i := len(hops) - 1; i >= 0; i-- {
		hop, err := netip.ParseAddr(strings.TrimSpace(hops[i]))
		if err != nil || hop.Zone() != "" {
			return netip.Addr{}, false
		}
		hop = hop.Unmap()
		if !s.boardProxyTrusted(hop) {
			return hop, proto == "https"
		}
	}
	return netip.Addr{}, false
}

func boardTransportAllowed(source netip.Addr, secure bool) bool {
	return source.IsValid() && (secure || source.IsPrivate())
}

func boardShareURL(r *http.Request, secure bool, token string) string {
	scheme := "http"
	if secure {
		scheme = "https"
	}
	host := r.Host
	// The browser origin preserves the address and port seen by the administrator.
	if origin, err := url.Parse(r.Header.Get("Origin")); err == nil && origin.Scheme == scheme &&
		origin.Host != "" && origin.User == nil && origin.Path == "" && origin.RawQuery == "" && origin.Fragment == "" {
		host = origin.Host
	}
	link := url.URL{
		Scheme: scheme, Host: host, Path: basepath.Join(basepath.BasePathFromContext(r.Context()), "/shared-board"),
		Fragment: token,
	}
	return link.String()
}

func normalizeBoardBaseURL(raw string) (string, error) {
	trimmed := strings.TrimSpace(raw)
	if trimmed == "" {
		return "", nil
	}
	if strings.ContainsAny(trimmed, " \t\r\n") {
		return "", errors.New("base URL must not contain whitespace")
	}
	normalized := normalizeBaseURL(trimmed)
	if strings.Contains(normalized, "/api/hassio_ingress/") {
		return "", errors.New("base URL must not contain an /api/hassio_ingress/ path")
	}
	parsed, err := url.Parse(normalized)
	if err != nil || parsed.Host == "" || parsed.User != nil || parsed.RawQuery != "" || parsed.Fragment != "" {
		return "", errors.New("base URL must be an absolute http(s) URL without query or fragment")
	}
	scheme := strings.ToLower(parsed.Scheme)
	if scheme != "http" && scheme != "https" {
		return "", errors.New("base URL must use http or https")
	}
	return normalized, nil
}

func normalizeBoardFooterText(raw string) (string, error) {
	normalized := strings.Join(strings.Fields(raw), " ")
	if utf8.RuneCountInString(normalized) > 60 {
		return "", errors.New("footer text must be at most 60 characters")
	}
	return normalized, nil
}

func joinBoardShareURL(base, token string) string {
	return normalizeBaseURL(base) + "/shared-board#" + token
}

func (s *Server) boardShareLink(r *http.Request, secure bool, token string) string {
	if base := s.getSetting(r.Context(), "board_base_url", "", ""); base != "" {
		return joinBoardShareURL(base, token)
	}
	return boardShareURL(r, secure, token)
}

func (s *Server) handleGetBoardShareSettings(w http.ResponseWriter, r *http.Request) {
	writeJSON(w, http.StatusOK, map[string]any{
		"base_url":    s.getSetting(r.Context(), "board_base_url", "", ""),
		"footer_text": s.getSetting(r.Context(), "board_footer_text", "", ""),
	})
}

func (s *Server) handleUpdateBoardShareSettings(w http.ResponseWriter, r *http.Request) {
	var req struct {
		BaseURL    *string `json:"base_url"`
		FooterText *string `json:"footer_text"`
	}
	if !decodeJSON(w, r, &req) {
		return
	}
	if req.BaseURL == nil && req.FooterText == nil {
		writeError(w, http.StatusUnprocessableEntity, "base_url or footer_text is required")
		return
	}
	var baseURL, footerText string
	if req.BaseURL != nil {
		normalized, err := normalizeBoardBaseURL(*req.BaseURL)
		if err != nil {
			writeError(w, http.StatusUnprocessableEntity, err.Error())
			return
		}
		baseURL = normalized
	}
	if req.FooterText != nil {
		normalized, err := normalizeBoardFooterText(*req.FooterText)
		if err != nil {
			writeError(w, http.StatusUnprocessableEntity, err.Error())
			return
		}
		footerText = normalized
	}
	ctx := r.Context()
	if req.BaseURL != nil {
		var err error
		if baseURL == "" {
			err = s.deleteSetting(ctx, "board_base_url")
		} else {
			err = s.setSetting(ctx, "board_base_url", baseURL)
		}
		if err != nil {
			writeInternalError(w, "save board base URL", err)
			return
		}
	}
	if req.FooterText != nil {
		var err error
		if footerText == "" {
			err = s.deleteSetting(ctx, "board_footer_text")
		} else {
			err = s.setSetting(ctx, "board_footer_text", footerText)
		}
		if err != nil {
			writeInternalError(w, "save board footer text", err)
			return
		}
	}
	writeJSON(w, http.StatusOK, map[string]any{
		"base_url":    s.getSetting(ctx, "board_base_url", "", ""),
		"footer_text": s.getSetting(ctx, "board_footer_text", "", ""),
	})
}

func (s *Server) boardShareAdmin(next http.HandlerFunc) http.Handler {
	return auth.RequireAdmin(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Cache-Control", "no-store")
		if s.DemoMode || s.isHomeAssistantMode() || auth.IsAPITokenAuth(r.Context()) || isBoardCrossOrigin(r) {
			writeError(w, http.StatusForbidden, "board sharing is unavailable")
			return
		}
		next(w, r)
	}))
}

func isBoardCrossOrigin(r *http.Request) bool {
	site := r.Header.Get("Sec-Fetch-Site")
	return site == "cross-site" || site == "same-site"
}

func (s *Server) handleListBoardShares(w http.ResponseWriter, r *http.Request) {
	rows, err := s.DB.QueryContext(r.Context(), `
		SELECT id, location_id, include_children, source_network, NULLIF(expires_at, 0)
		FROM location_board_shares WHERE expires_at = 0 OR expires_at > ? ORDER BY id DESC
	`, time.Now().Unix())
	if err != nil {
		writeInternalError(w, "list board shares", err)
		return
	}
	defer rows.Close()
	shares := []locationBoardShare{}
	for rows.Next() {
		var share locationBoardShare
		if err := rows.Scan(&share.ID, &share.LocationID, &share.IncludeChildren, &share.SourceNetwork, &share.ExpiresAt); err != nil {
			writeInternalError(w, "read board share", err)
			return
		}
		shares = append(shares, share)
	}
	if err := rows.Err(); err != nil {
		writeInternalError(w, "read board share list", err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"shares": shares})
}

func (s *Server) boardShareURLForRequest(r *http.Request, token string) string {
	_, secure := s.boardRequestSource(r)
	if r.TLS != nil {
		secure = true
	}
	return s.boardShareLink(r, secure, token)
}

func (s *Server) handleGetBoardShare(w http.ResponseWriter, r *http.Request) {
	id, err := parseIDParam(r, "id")
	if err != nil || id <= 0 {
		writeError(w, http.StatusBadRequest, "invalid share id")
		return
	}
	var share locationBoardShare
	var token string
	err = s.DB.QueryRowContext(r.Context(), `
		SELECT id, location_id, include_children, source_network, NULLIF(expires_at, 0), token
		FROM location_board_shares
		WHERE id = ? AND (expires_at = 0 OR expires_at > ?)
	`, id, time.Now().Unix()).Scan(
		&share.ID, &share.LocationID, &share.IncludeChildren, &share.SourceNetwork, &share.ExpiresAt, &token,
	)
	if errors.Is(err, sql.ErrNoRows) {
		writeError(w, http.StatusNotFound, "board share not found")
		return
	}
	if err != nil {
		writeInternalError(w, "load board share", err)
		return
	}
	link := s.boardShareURLForRequest(r, token)
	qrPNG, err := qrcode.Encode(link, qrcode.Medium, 256)
	if err != nil {
		writeInternalError(w, "encode board share QR code", err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"share": share, "url": link, "qr_png": qrPNG})
}

func (s *Server) handleCreateBoardShare(w http.ResponseWriter, r *http.Request) {
	sourceAddr, secure := s.boardRequestSource(r)
	if !boardTransportAllowed(sourceAddr, secure) {
		writeError(w, http.StatusForbidden, "board sharing requires HTTPS or a recognized private network source")
		return
	}
	if contentType, _, err := mime.ParseMediaType(r.Header.Get("Content-Type")); err != nil || contentType != "application/json" {
		writeError(w, http.StatusUnsupportedMediaType, "application/json is required")
		return
	}
	var req struct {
		LocationID      int64  `json:"location_id"`
		IncludeChildren bool   `json:"include_children"`
		SourceNetwork   string `json:"source_network"`
		ExpiresInDays   *int   `json:"expires_in_days"`
	}
	if !decodeJSON(w, r, &req) {
		return
	}
	if req.ExpiresInDays == nil || *req.ExpiresInDays < 0 || *req.ExpiresInDays > 30 {
		writeError(w, http.StatusUnprocessableEntity, "expiry must be 0 (no expiration) or between 1 and 30 days")
		return
	}
	source := strings.TrimSpace(req.SourceNetwork)
	prefix, _ := netip.ParsePrefix(source)
	if addr, err := netip.ParseAddr(source); err == nil && addr.Zone() == "" {
		addr = addr.Unmap()
		prefix = netip.PrefixFrom(addr, addr.BitLen())
	}
	if !prefix.IsValid() || prefix.Bits() == 0 || prefix.Addr().Is4In6() {
		writeError(w, http.StatusUnprocessableEntity, "an IPv4 or IPv6 address or a specific CIDR is required")
		return
	}
	share := locationBoardShare{
		LocationID: req.LocationID, IncludeChildren: req.IncludeChildren,
		SourceNetwork: prefix.Masked().String(),
	}
	// SQLite uses zero to represent links without an expiration date.
	var expiresAt int64
	if *req.ExpiresInDays > 0 {
		expiresAt = time.Now().Add(time.Duration(*req.ExpiresInDays) * 24 * time.Hour).Unix()
		share.ExpiresAt = &expiresAt
	}
	var secret [boardShareTokenBytes]byte
	rand.Read(secret[:])
	token := boardSharePrefix + base64.RawURLEncoding.EncodeToString(secret[:])
	link := s.boardShareLink(r, secure, token)
	qrPNG, err := qrcode.Encode(link, qrcode.Medium, 256)
	if err != nil {
		writeInternalError(w, "encode board share QR code", err)
		return
	}
	err = s.DB.QueryRowContext(r.Context(), `
		INSERT INTO location_board_shares (location_id, include_children, source_network, token, expires_at)
		SELECT id, ?, ?, ?, ? FROM locations WHERE id = ?
		RETURNING id
	`, share.IncludeChildren, share.SourceNetwork, token, expiresAt, share.LocationID).Scan(&share.ID)
	if errors.Is(err, sql.ErrNoRows) {
		writeError(w, http.StatusNotFound, "location not found")
		return
	}
	if err != nil {
		writeInternalError(w, "create board share", err)
		return
	}
	writeJSON(w, http.StatusCreated, map[string]any{"share": share, "token": token, "url": link, "qr_png": qrPNG})
}

func (s *Server) handleRevokeBoardShare(w http.ResponseWriter, r *http.Request) {
	id, err := parseIDParam(r, "id")
	if err != nil || id <= 0 {
		writeError(w, http.StatusBadRequest, "invalid share id")
		return
	}
	if _, err := s.DB.ExecContext(r.Context(), "DELETE FROM location_board_shares WHERE id = ?", id); err != nil {
		writeInternalError(w, "revoke board share", err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

type sharedBoardAccess struct {
	locationID      int64
	includeChildren bool
}

func (s *Server) authorizeSharedBoard(w http.ResponseWriter, r *http.Request, limiter *loginRateLimiter) *sharedBoardAccess {
	w.Header().Set("Cache-Control", "private, no-store")
	w.Header().Set("Referrer-Policy", "no-referrer")
	w.Header().Set("X-Robots-Tag", "noindex, nofollow")
	source, secure := s.boardRequestSource(r)
	if s.DemoMode || s.isHomeAssistantMode() || !boardTransportAllowed(source, secure) || isBoardCrossOrigin(r) {
		writeError(w, http.StatusForbidden, "board is unavailable")
		return nil
	}
	if !limiter.Allow(source.String()) {
		w.Header().Set("Retry-After", "60")
		writeError(w, http.StatusTooManyRequests, "too many requests")
		return nil
	}
	scheme, token, ok := strings.Cut(r.Header.Get("Authorization"), " ")
	if !ok || !strings.EqualFold(scheme, "Bearer") || !strings.HasPrefix(token, boardSharePrefix) ||
		len(token) != len(boardSharePrefix)+base64.RawURLEncoding.EncodedLen(boardShareTokenBytes) {
		writeError(w, http.StatusForbidden, "board is unavailable")
		return nil
	}
	var board sharedBoardAccess
	var network string
	err := s.DB.QueryRowContext(r.Context(), `
		SELECT b.location_id, b.include_children, b.source_network
		FROM location_board_shares b
		WHERE b.token = ? AND (b.expires_at = 0 OR b.expires_at > ?)
	`, token, time.Now().Unix()).Scan(&board.locationID, &board.includeChildren, &network)
	if errors.Is(err, sql.ErrNoRows) {
		writeError(w, http.StatusForbidden, "board is unavailable")
		return nil
	}
	if err != nil {
		writeInternalError(w, "load shared board", err)
		return nil
	}
	prefix, err := netip.ParsePrefix(network)
	if err != nil || !prefix.Contains(source) {
		writeError(w, http.StatusForbidden, "board is unavailable")
		return nil
	}
	return &board
}

func (s *Server) handleReadSharedBoard(w http.ResponseWriter, r *http.Request) {
	board := s.authorizeSharedBoard(w, r, s.BoardShareLimiter)
	if board == nil {
		return
	}
	cards, err := s.listLocationBoardCards(r.Context(), board.locationID, board.includeChildren)
	if err != nil {
		writeInternalError(w, "load shared board stock", err)
		return
	}
	paths, err := locationHierarchyMap(r.Context(), s.DB)
	if err != nil {
		writeInternalError(w, "load shared board locations", err)
		return
	}
	for i := range cards {
		cards[i].LocationName = paths[cards[i].LocationID]
	}
	writeJSON(w, http.StatusOK, map[string]any{
		"name":        paths[board.locationID],
		"cards":       cards,
		"footer_text": s.getSetting(r.Context(), "board_footer_text", "", ""),
	})
}

func (s *Server) handleSharedBoardThumbnail(w http.ResponseWriter, r *http.Request) {
	board := s.authorizeSharedBoard(w, r, s.BoardImageLimiter)
	if board == nil {
		return
	}
	id := r.PathValue("id")
	if !media.IsValidID(id) || s.MediaStore == nil {
		writeError(w, http.StatusNotFound, "image not found")
		return
	}

	// Resolve the current cover again. A previous board response can outlive
	// a cover replacement, an inventory move, or consumption of the last item.
	var thumbnailID string
	err := s.DB.QueryRowContext(r.Context(), locationBoardScopeSQL+`
		SELECT img.thumbnail_id FROM custom_field_images img
		JOIN products p ON p.cover_image_id = img.id
		JOIN items i ON i.product_id = p.id
		JOIN selected_locations l ON l.id = i.location_id
		WHERE img.id = ? AND img.thumbnail_id IS NOT NULL
		  AND i.consumed_on_date IS NULL AND NOT `+imageSensitiveSQL+`
		LIMIT 1
	`, board.locationID, board.includeChildren, id).Scan(&thumbnailID)
	if errors.Is(err, sql.ErrNoRows) {
		writeError(w, http.StatusNotFound, "image not found")
		return
	}
	if err != nil {
		writeInternalError(w, "load shared board thumbnail", err)
		return
	}
	s.streamImage(w, r, thumbnailID, "image/jpeg", -1)
}
