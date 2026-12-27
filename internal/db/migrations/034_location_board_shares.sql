CREATE TABLE location_board_shares (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    location_id INTEGER NOT NULL REFERENCES locations(id) ON DELETE CASCADE,
    include_children INTEGER NOT NULL CHECK (include_children IN (0, 1)),
    source_network TEXT NOT NULL,
    token_hash TEXT NOT NULL UNIQUE,
    expires_at INTEGER NOT NULL
);

CREATE INDEX idx_location_board_shares_location ON location_board_shares(location_id);
