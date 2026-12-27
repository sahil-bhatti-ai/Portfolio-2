# Weekly update

Use this prompt with Codex in the portfolio checkout.

> Refresh the Private Collection for this week in Asia/Kolkata. Follow docs/collection/WEEKLY_UPDATE.md. Research fresh releases and overlooked classics, curate 10 movies, 5 series, 10 non-fiction books and 5 fiction books, add one thematic collection and check previous picks. Validate a new private file, test the import in isolation and report changes and gaps. Keep the existing design and personal history intact.

1. Find the latest private edition alongside the checkout in `../private-editions/` or a provided backup. Copy it to a new dated file. Never post the dataset to GitHub. If a protected database is available, compare dates and reconcile any intervening updates first.
2. Review prior editions, ratings, saves and explicit dismissals where authorized. Check sources per [research methodology](RESEARCH_METHODOLOGY.md). Update canonical records, preserve stable IDs and retain all old works. Choose one lead per category by placing it first in that category’s picks. Add original reasons and a new thematic group. Set edition.date to the India calendar date.
3. From the repo root run the checks below. Supply an absolute private file path. The first command validates without database access. Apply only to the intended database. The importer reports additions, changes and overlap with the previous edition. Inspect source changes in a private diff before applying.

```sh
pnpm --filter @bysahil/web exec tsx scripts/collection.ts "$FILE"
pnpm --filter @bysahil/web exec tsx scripts/collection.ts "$FILE" --apply
pnpm test
pnpm typecheck
pnpm lint
pnpm build
```

4. Reapply in the test database. Expect zero changes. Check the archive and all four lead titles, existing progress, mobile views, and anonymous redirects. The repository's e2e preparation script resets its test database. Use only a disposable instance.
5. Keep each dated JSON and database backup private. Failed transactions roll back automatically. To reverse an editorial mistake without erasing history, create a new dated edition using the prior picks and groups and restore prior metadata by ID while retaining newly added IDs. Never delete activity or reset a live database. A same-date reimport permits corrected work metadata but cannot change the pick list or groups.
