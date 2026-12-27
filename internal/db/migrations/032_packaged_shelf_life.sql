ALTER TABLE items ADD COLUMN shelf_life_value INTEGER;
ALTER TABLE items ADD COLUMN shelf_life_unit TEXT;

ALTER TABLE shopping_cart_items ADD COLUMN shelf_life_value INTEGER;
ALTER TABLE shopping_cart_items ADD COLUMN shelf_life_unit TEXT;
