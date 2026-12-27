# Private Collection

Sign in as the configured GitHub owner. Open **Private Collection** in the admin header. Direct links are `/admin/collection`, `/admin/cinema` and `/admin/library`. Movies, series, fiction and non-fiction each have Discover, All titles, Collections, My list, Journal and Archive views.

Use **All titles** to search the selected category, including notes and custom shelf names. Pick a mood, time or page budget before asking for a random choice. Missing durations or page counts are excluded from budgeted results. Open a title to record progress. Setting Finished records a date in India. Start again retains previous completions. Each save checks the last revision. Copy any unsaved text before reloading a stale tab.

## Installation

The application uses its existing GitHub owner identity, Auth.js session store and DATABASE_URL. Apply the additive migration with `pnpm db:migrate` against the intended database before opening these pages. Import the private JSON following [Weekly update](WEEKLY_UPDATE.md). Without a catalog, the owner sees an empty state. Never put the JSON, activity, credentials, screenshots or backups in this public repository. Normal CMS exports exclude these tables. Keep separate private database backups.

## Implementation checklist

- [x] Shared authenticated pages and server-side mutation check
- [x] Independent browsing, matching and journal controls
- [x] Validated editorial import and dated archive
- [x] Responsive original artwork and reduced motion
- [x] Local production build and browser checks
- [ ] Complete title-level editorial notes and missing source fields
- [ ] Verify current streaming availability, trailers and edition details before publishing them
- [ ] Review licensed artwork options, richer statistics and accessibility on physical devices
- [ ] Separately authorized production release and private data import

See [schema](CONTENT_SCHEMA.md), [method](RESEARCH_METHODOLOGY.md) and [design](DESIGN_SYSTEM.md).
