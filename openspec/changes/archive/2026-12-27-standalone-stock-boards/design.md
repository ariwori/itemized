## Decisions

Render the existing location board URL outside the authenticated application shell after the sign-in check. Open it with a native link so the original location list stays intact. Provide a direct Locations link for standalone and bookmarked tabs.

Serve only the generated JPEG thumbnail of a current cover on an in-scope stocked product. Check the same share authorization on every request and use a separate image rate limit. Fetch nearby thumbnails with the bearer header, omit cookies, and revoke temporary image URLs when cards disappear. Missing photos retain a consistent placeholder.
