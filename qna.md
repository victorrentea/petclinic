# gh#25 — Paginate & sort the Owners grid: Q&A

Issue: the Owners grid should be sortable by any column and paginated in pages of 5, 10 or 20 rows.
Grilled on 2026-12-09. **Decided** = answered by Victor; **Open** = my recommendation, not yet confirmed.

Facts found on the way (dev DB, 52 owners, Postgres 16.2):
- Business target: **~100,000 owners next year**.
- `GET /api/owners` has no caller but the Angular owner list (Grafana, 30 days).
- `owners` has **no index but the PK**: the `owners_name_idx` cited in the issue comment does not exist on this branch.
- DB collation is `C.UTF-8` (byte order): `Śliwiński` sorts after `Wensleydale`. ICU collations are available.
- Address is free text with the house number in front or behind (`12 Boltzmanngasse` / `Boltzmanngasse 5`);
  Telephone mixes formats (`(0044)…`, `+44…`, `0034…`): sorting either gives a meaningless order.
- City is clustered (Winnetka 25, London 5): sorting by it needs tie-breakers.
- `Owner.pets` is `LAZY` with no batch fetching: one extra query per owner on the page.

| # | Question | Answer | Status |
|---|---|---|---|
| 1 | Page/sort on the server or in the browser? | Server-side, via Spring Data `Pageable`/`Sort`: 100k owners next year. | Decided |
| 2 | Change `GET /api/owners` in place or add a new endpoint? | In place: it returns a page now. Nobody but the frontend calls it. | Decided |
| 3 | JSON shape of the page? | Hand-written flat `OwnerPageDto` record `{content, totalElements, totalPages, number, size}`, matching the existing `owner-page.ts`. | Decided |
| 4 | Which columns are sortable? | **Name and City only.** Address and Telephone sort meaninglessly (see facts); Pets is not sortable. | Decided |
| 5 | How do names compare when sorted? | ICU collation on the columns: a migration sets `last_name`, `first_name`, `city` to `COLLATE "und-x-icu"`. | Decided |
| 6 | How does the client ask for a sort? | Whitelisted enum: `?sort=name\|city&dir=asc\|desc`; any other value is a 400. No raw `Pageable` sort, so no `sort=pets.name` and no entity field names in the API. | Open |
| 7 | Tie-breakers? | Name → `last_name, first_name, id`; City → `city, last_name, first_name, id`. The trailing `id` stops a page from repeating or skipping a row (25 × Winnetka, 25 × Kevin McCallister). | Open |
| 8 | Which indexes? | One `V4` migration: `(last_name, first_name, id)` and `(city, last_name, first_name, id)`, both inheriting the ICU collation; `desc` is served by a backward scan. | Open |
| 9 | The last-name search (`LIKE 'x%'`) can't use an ICU index: what then? | Add `(last_name text_pattern_ops)` for the prefix search. Keep it case-sensitive as today; case-insensitive search is a separate issue. | Open |
| 10 | Default sort when none is given? | Name ascending. | Open |
| 11 | Page sizes: who enforces 5/10/20? | The server too: `size ∈ {5,10,20}`, else a 400; default 10. A client can't ask for 100k rows. | Open |
| 12 | Return `totalElements` (a `count(*)` per request)? | Yes: the paginator needs it, and a count over 100k rows costs milliseconds. No `Slice`. | Open |
| 13 | Pets N+1 on each page? | `@BatchSize(size = 20)` on `Owner.pets`: one extra query per page. Not `JOIN FETCH`, which with a collection makes Hibernate page in memory (HHH90003004). | Open |
| 14 | What resets the page to 0? | A new search, a sort change, or a page-size change. | Open |
| 15 | A page past the end (an owner was deleted meanwhile)? | The server returns an empty page with correct totals; the UI then jumps to the last page. | Open |
| 16 | Which UI widgets? | Angular Material `mat-paginator` (`pageSizeOptions [5,10,20]`) + `matSort` headers on the existing Bootstrap table. Promote it to `design-system/` when a second grid needs paging. | Open |
| 17 | Keep page/sort/search in the URL? | Yes, as query params `/owners?lastName=&page=&size=&sort=&dir=`: refresh, Back and shared links keep the position. | Open |
| 18 | Hint that Name sorts by *last* name? | A tooltip on the Name header ("Sorted by last name, then first name"). Alternatives A/B/C from the issue comment stay for the demo. | Open |
| 19 | Empty result message? | "No owners with last name starting with X" on an empty `content`, instead of today's `owners == null` check. | Open |
| 20 | Tests? | Backend REST test: paging, both sorts, the tie-breaker, ICU order (`Śliwiński` before `Tremaine`), 400 on a bad sort/size. One test on 100k `generate_series` rows asserting an index scan via `EXPLAIN`. Karma spec for the component; update `owner-search.feature`. | Open |
| 21 | Contract artifacts? | Regenerate `openapi.yaml` (`OpenApiExtractorTest`) and the frontend `generated/api-types.ts`. | Open |
| 22 | The issue comment's stale `owners_name_idx` claim? | Correct it with a comment on gh#25 once the index exists. | Open |
| 23 | Dev DB junk (25 duplicate Kevin McCallisters, 2 `Acceptance…` rows from test runs)? | Out of scope here: a separate issue on test isolation against the dev DB. | Open |
