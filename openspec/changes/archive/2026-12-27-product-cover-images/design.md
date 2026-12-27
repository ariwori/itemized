## Storage and reads

The product has an optional foreign key to the existing image metadata table. A cover metadata row owns both the full image and a separately stored JPEG thumbnail. Both sizes use the existing authenticated image endpoint. The list requests the thumbnail by image ID, so a replacement changes the URL and bypasses cached copies of the old image.

The browser downsizes photos before upload. The server generates the thumbnail once, after checking the image format and decoded dimensions. It removes both files when the image row is reclaimed and tracks both blob IDs during orphan cleanup.

## Editing

The picker stages media independently of the product form. Saving a product changes the cover in the same transaction as the other product fields. The existing orphan grace period covers uploads left behind by cancelled or failed saves.

Selecting an existing photo copies the media only if the source is attached to a non-sensitive product field and has no sensitive references. The copy stays available if the original field is deleted. Cover IDs cannot be assigned to custom field values.
