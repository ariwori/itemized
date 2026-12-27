ALTER TABLE custom_field_images ADD COLUMN thumbnail_id TEXT;

ALTER TABLE products ADD COLUMN cover_image_id TEXT REFERENCES custom_field_images(id);

CREATE INDEX idx_products_cover_image_id ON products(cover_image_id)
    WHERE cover_image_id IS NOT NULL;
