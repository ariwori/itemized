-- NULL preserves name-based ordering until the siblings are explicitly reordered.
ALTER TABLE categories ADD COLUMN sort_order INTEGER CHECK (sort_order IS NULL OR sort_order >= 0);
ALTER TABLE locations ADD COLUMN sort_order INTEGER CHECK (sort_order IS NULL OR sort_order >= 0);

-- A rank belongs to its original sibling group, including when a parent is deleted.
CREATE TRIGGER categories_reset_sort_order_on_reparent
AFTER UPDATE OF parent_id ON categories
WHEN OLD.parent_id IS NOT NEW.parent_id AND NEW.sort_order IS NOT NULL
BEGIN
    UPDATE categories SET sort_order = NULL WHERE id = NEW.id;
END;

CREATE TRIGGER locations_reset_sort_order_on_reparent
AFTER UPDATE OF parent_id ON locations
WHEN OLD.parent_id IS NOT NEW.parent_id AND NEW.sort_order IS NOT NULL
BEGIN
    UPDATE locations SET sort_order = NULL WHERE id = NEW.id;
END;
