-- Store board share tokens so board management can display existing links and QR codes.
-- Existing links are intentionally regenerated; previously copied links stop working.
-- itemized:no_fk_tx
CREATE TABLE location_board_shares_new (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    location_id INTEGER NOT NULL REFERENCES locations(id) ON DELETE CASCADE,
    include_children INTEGER NOT NULL CHECK (include_children IN (0, 1)),
    source_network TEXT NOT NULL,
    token TEXT NOT NULL,
    expires_at INTEGER NOT NULL
);

INSERT INTO location_board_shares_new (id, location_id, include_children, source_network, token, expires_at)
SELECT
    id,
    location_id,
    include_children,
    source_network,
    'board_' || substr(lower(hex(randomblob(32))), 1, 43),
    expires_at
FROM location_board_shares;

DROP TABLE location_board_shares;
ALTER TABLE location_board_shares_new RENAME TO location_board_shares;

CREATE INDEX idx_location_board_shares_location ON location_board_shares(location_id);
CREATE UNIQUE INDEX idx_location_board_shares_token ON location_board_shares(token);
