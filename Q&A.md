# Q&A: Owners grid, pagination and sorting (#25)

Issue: the grid must be sortable by any column and paginated in pages of 5, 10 or 20 rows.

Facts these answers rely on (checked on 2026-12-08):
- **Volume:** ~100,000 owners expected by end of 2027 (see AGENTS.md).
- **Today:** `GET /api/owners?lastName=` returns every match as a `List<OwnerDto>`, and the SPA renders a plain `<table>`.
- **Data is messy:** 7 × "Kevin McCallister" (6 identical rows), mixed address formats, and phones typed 4 ways (`(0044)…`, `+44…`, `0034…`, local).
- **Not yet in the schema** (corrected): the ICU collation `und-x-icu` on `first_name`, `last_name` and `city`, and the indexes `(last_name, first_name, id)` and `(city, id)`, existed only in a dev database, never in a migration. `V4__owners_sort_indexes.sql` now adds them.
- **Angular Material 16** is installed, but no `mat-table`/`mat-paginator`/`mat-sort` is used anywhere yet. The design system holds only `<app-combo>`.

## Decided (with Victor)

1. **Who pages and sorts? The server.** At 100k owners the browser must never receive them all.
2. **Name column:** displayed as `McCallister, Kevin` and sorted by `last_name, first_name, id`, so what the eye reads is what the order follows. The other options (sort by first name, keep `Kevin McCallister`, split the column in two) are in the issue comment: https://github.com/victorrentea/petclinic/issues/25#issuecomment-7511696241
3. **Pets:** not sortable. Sorting a list of names doesn't mean anything.
4. **Address:** not sortable. It's free text with the house number sometimes first and sometimes last, so a sort would be garbage.
5. **Telephone:** not sortable. A text sort would group numbers by how they were typed, not by number. Normalizing to E.164 is out of scope, and no issue gets opened for it.
6. **Default order:** Name ▲. A third click on a sorted header goes back to Name ▲, not to `id` order. This is a nitpick and can change at the demo.

So the only sortable columns are **Name** and **City**. Every sort ends with `, id` so ties never repeat or skip a row across pages.

## Decided: the recommendations, adopted as written (with the corrections noted)

### 7. Change `GET /api/owners` in place, or add a new endpoint?
**Change it in place** to return a page. Its only real client is our SPA; the MCP server reads owners by id and never lists them. The tests that call it (`OwnerTest`, `AddVisitApiTest`, `OwnerSearchThroughLatencyProxyTest`, `BasicAuthenticationConfigTest`, `owners.feature`) get updated. A second endpoint would leave an unbounded "give me all 100k" call alive, which is exactly what we're removing. `openapi.yaml` changes, so the tech-leads CODEOWNERS review applies.

### 8. What JSON shape does a page have?
**Use our own small record `OwnerPageDto(content, totalElements)`**, not a serialized `PageImpl`. Spring Data 3.3+ warns that the `PageImpl` JSON is not a stable contract. `VIA_DTO` mode nests the totals under `page`, and that shape doesn't match the unused `owner-page.ts` either. The grid needs only the rows and the total. Reuse `owner-page.ts` by trimming it to those two fields, rather than adding a second interface.

### 9. What does the sort parameter look like in the API?
**Use our own vocabulary, checked against an allow-list:** `sort=name|city` and `direction=asc|desc`, mapped on the server to `last_name, first_name, id` and `city, id`. Don't expose Spring's raw `sort=<anyEntityProperty>`. That raw form leaks entity field names into the contract and lets a client sort by an unindexed column (`address`) or a collection (`pets`). Anything else gets **400**, never 500.

### 10. Which page sizes does the server accept?
**Exactly 5, 10 or 20; anything else gets 400.** The issue states the sizes, and a hard cap keeps a client from asking for `size=100000`. Spring's global default cap is 2000, which is too generous here. The default when `size` is omitted is 10.

### 11. A page beyond the last one (e.g. after deletes)?
**Return 200 with empty `content` and the real `totalElements`.** The SPA then jumps to the last page that exists. That's not an error, just stale navigation.

### 12. Offset or keyset paging?
**Offset (`LIMIT/OFFSET`).** The grid jumps to arbitrary pages, which keyset paging can't do. At 100k rows, the deepest page (offset ~99,995 walking the `(last_name, first_name, id)` index) should cost tens of milliseconds. Measure it once against 100k generated rows (`EXPLAIN ANALYZE`) before the PR, rather than guessing. The `COUNT(*)` behind `totalElements` (filtered by the `last_name` prefix index) is in the same range.

### 13. How do the pets of a page get loaded?
**Don't `JOIN FETCH` pets in the paged query.** Hibernate would then paginate **in memory** (warning `HHH90003004`), loading all 100k owners to return 10. Load the owner page first, then fetch the pets of those ≤ 20 owners in one more query: `@BatchSize(size = 20)` on `Owner.pets`, or a second `WHERE owner_id IN (...)` query. Result: 4 queries per page (owners, count, pets, and their visits, which `PetDto` includes: `@BatchSize` on `Pet.visits` too), independent of the page size. Today it's 1 + N lazy loads.

### 14. Search box and paging: how do they interact?
**A new search, a sort change and a page-size change all reset to page 1.** Only the paginator arrows keep the current sort and filter. The `lastName` filter applies **server-side** together with page and sort, so the total is the number of matches, not of all owners. Only the latest request may answer: the URL drives the load through `switchMap`.

### 15. Does the grid state survive leaving the page?
**Yes: put it in the URL query string,** e.g. `/owners?lastName=Pot&sort=city&direction=desc&page=2&size=20`. Then opening an owner and pressing Back lands on the same page, and a URL pasted to a colleague shows the same grid. Don't use localStorage: it is invisible and leaks between tabs.

### 16. Material widgets directly, or through the design system?
**Use `mat-sort-header` and `mat-paginator` directly in the owner list now.** This is the first grid that pages. Wrap them in `design-system/` when the second grid needs it (Visits, Vets), not speculatively. Keep the Bootstrap `table table-striped` look so the page doesn't change style mid-demo. Material's sort works on a plain `<table>` with `matSort`; `mat-table` isn't needed.

### 17. Tests: which layers prove it?
- **Backend API tests (TDD), `OwnerTest`:** page size and total, sort by name with the `id` tiebreaker across the 7 Kevins on 2 pages (no repeat, no gap), sort by city both directions, filter combined with paging, 400 for `sort=address` and `size=7`, an empty page past the end.
- **Query count:** a test asserting 4 SQL statements per page whatever the page size. It guards the decision in answer 13.
- **Karma, `owner-list.component.spec`:** changing sort or page size resets to page 1, and the URL query params are written and read back.
- **Playwright (`petclinic-test`):** one happy path. Open owners, sort by City ▼, switch to 5 rows, go to page 2, open an owner, press Back, and land on the same page.

### 18. Seed data: enough rows to see paging at the demo?
**Yes, as is.** The seed has 26 owners: 2 pages at 20, 6 at 5. The 6 Kevin clones (ids 31–36) live only in the dev DB; they don't come from the seed. They're useful to demo the tiebreaker, but `./start-database.sh` wipes them. Don't add them to the seed; the API test covers ties.
