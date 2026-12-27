# Private data contract

The runtime contract lives in [model.ts](../../apps/web/src/collection/model.ts). The [importer](../../apps/web/scripts/collection.ts) validates the whole file before starting a transaction.

- `works[]` stores one record per stable ID. Use a film slug and release year, TVmaze ID or Goodreads ID with the appropriate film-, tv- or gr- prefix. Keep identifiers unchanged after corrections. Distinguish adaptations and remakes. One book entry describes one reference edition. Verify ISBNs and translations before merging.
- `kind` is movie, series, fiction or essay. The last is displayed as Non-fiction. Required metadata includes title, byline, year, tags, HTTPS source and retrieval date. Optional fields include reason, mood, scores, credits, season counts, minutes, pages, publisher and edition link. Omit unavailable fields.
- `edition` contains a unique ISO date, 30 ordered pick IDs and groups. Each group has a title, kind, original editorial guidance in why, and at least two ordered IDs. The archive preserves membership and order while displaying the latest canonical metadata.
- `collection_activity` stores journal records by owner and work ID. A separate settings row carries interests and the annual goal. The import never writes to this table. The Activity schema validates notes, scores, progress, dates, shelf and favorites. Only the server supplies owner identity.

The page loads the full catalog after authorization and renders shelves incrementally. Measure payload size before significantly expanding the archive.
