# Q&A — #25 Add pagination to Owners grid

Issue: https://github.com/victorrentea/petclinic/issues/25 — the grid should be sortable by any
column and paginated in pages of 5, 10 or 20 rows.

Context: the product owner expects ~100,000 owners within a year (today: 2026-12-02). Today
`GET /api/owners` returns every owner with their pets, unsorted; `owners` has no index;
pets load lazily, one query per owner.

## Decided

| # | Question | Decision |
|---|---|---|
| 1 | Page and sort on the server or in the browser? | Server: at 100k owners the full list can't travel to the browser |
| 2 | New endpoint or change `GET /api/owners`? | Change it in place: only the owners grid and ~5 Playwright tests call it (not the chatbot, not MCP) |
| 3 | Which columns sort, and by what? | Only Name (first name, then last name) and City. Address and Telephone are free-format in the data (house number first, last or missing; phones as `(0044)…`, `+44…`, bare digits), so their order means nothing; Pets is a list. In reading order: Łukasz between Lady and Tom, not after Wendy |
| 4 | Response shape? | Hand-written `OwnerPageDto {content, totalElements, totalPages, number, size}`, matching the frontend's `owner-page.ts` |

## Open — recommended answers

| # | Question | Recommendation | Why |
|---|---|---|---|
| 5 | Which values may `sort` take? | Only `name` or `city` with `asc`/`desc`; anything else → 400. `name` expands to first name, then last name | Without a fixed list a client could sort by any field, including unindexed ones |
| 6 | Two owners with the same sort value? | Always break ties by `id` after the chosen column | Otherwise equal rows reorder between queries and an owner shows on two pages or on none |
| 7 | Defaults and limits | Name ascending, 10 rows. API accepts 1–20 rows and rejects more with 400; the screen offers 5/10/20 | The limit stops a single request from asking for all 100k owners again |
| 8 | First page is 0 or 1? | 0 in the API (Spring); the screen shows "1–10 of N" | Angular Material's paginator translates it |
| 9 | Page after a search, sort or page-size change? | Back to the first page | Otherwise you land on page 7 of a 2-page result |
| 10 | The search is case-sensitive ("mc" misses "McCallister"). Fix now? | No, separate issue | It needs a different index and changes behaviour #25 didn't ask about |
| 11 | How do the page's pets load? | `@BatchSize(size = 20)` on `Owner.pets`: one second query for the page. Never fetch pets in the page query | Fetching a collection in a paged query makes Hibernate load all rows and page in memory |
| 12 | Which indexes, and which collation? | New Flyway migration: `first_name`, `last_name`, `city` collated `und-x-icu`; indexes `owners(last_name varchar_pattern_ops)` for the prefix search, `owners(first_name, last_name, id)` and `owners(city, id)` for the two sorts | The dev DB is `C.UTF-8`, which orders bytes ("Łukasz" after "Wendy"); a pattern-ops index is what serves `LIKE 'x%'` on such a column |
| 13 | Exact total on every request? | Yes | `count(*)` over 100k rows is a few ms, and "1–10 of 100,000" needs it |
| 14 | Which grid component? | Angular Material paginator + sort headers on Name and City of the existing table, no `mat-table` rewrite | Least churn; the design system gets it only if a second grid needs it |
| 15 | Page state in the URL? | Yes: `/owners?lastName=&page=&size=&sort=` | Refresh, Back and shared links keep the page |
| 16 | Empty result? | "No owners found", paginator hidden, "Add Owner" still visible | Today "Add Owner" disappears with the table |
| 17 | How do we test it? | MockMvc: default page, each sort, tie-break, 400 on size 21 and on an unknown sort. One Playwright spec creating 25 owners: 5/10/20, paging, sorting by Name and City. Update the ~5 tests calling `GET /api/owners` | Tests start from an empty database, so each creates its own owners |
| 18 | How do we prove it holds at 100k? | One manual check: 100k owners via `generate_series` in a scratch DB, `EXPLAIN ANALYZE` the page queries: indexes used, < 50 ms. Not in the demo seed | That's the real acceptance criterion; the demo dataset stays small |
| 19 | Do the chatbot or MCP tools change? | No | None reads `/api/owners`; the MCP tools fetch a single owner's profile |

## Found on the way (outside #25)

- The deployment diagram misses Claude Code agents (`.mcp.json` → `:8080/mcp`) as a caller, and
  draws the chatbot's three calls (MCP tools, `GET /api/specialties/feed`, `/actuator/health`) as one edge.
- `.mcp.json` in this public repo carries an MCP API key and a bearer token: fine if demo values, otherwise rotate them.
