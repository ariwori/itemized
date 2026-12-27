ALTER TABLE items ADD COLUMN consumption_batch_id TEXT;
ALTER TABLE items ADD COLUMN consumption_batch_size INTEGER;

CREATE INDEX idx_items_consumption_batch_id ON items(consumption_batch_id)
    WHERE consumption_batch_id IS NOT NULL;

-- Existing restore and item-edit paths must detach a changed consumption event
-- from its old batch. Other edits, such as moving an item, keep the batch intact.
CREATE TRIGGER items_clear_consumption_batch
AFTER UPDATE OF consumed_on_date, consumed_reason ON items
WHEN OLD.consumption_batch_id IS NOT NULL
    AND NEW.consumption_batch_id IS OLD.consumption_batch_id
    AND (NEW.consumed_on_date IS NOT OLD.consumed_on_date
        OR NEW.consumed_reason IS NOT OLD.consumed_reason)
BEGIN
    UPDATE items SET consumption_batch_id = NULL, consumption_batch_size = NULL
    WHERE id = NEW.id;
END;
