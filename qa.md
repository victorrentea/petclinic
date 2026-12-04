# Q&A — #25 Add pagination to Owners grid

> Issue: "The grid should be sortable by any column, should be paginated in pages of 5, 10, or 20 rows."

**Answered** = Victor decided. **Suggested** = my recommended answer; not confirmed yet.

## Decided

### Q1. Start fresh or reuse the `Devoxx26` attempt? — **Answered: fresh**
New branch from `main`. `Devoxx26` (commit `9e0ef169`) is only a reference, never cherry-picked.
Delete the leftover `petclinic-frontend/src/app/owners/owner-page.ts` that the revert left on `main`.

### Q2. Paginate on the server or in the browser? — **Answered: server-side**
The business confirmed ~100,000 owners within a year (recorded in `AGENTS.md`), so client-side paging is out.

### Q3. Change the `GET /api/owners` contract? — **Answered: A, replace it**
`GET /api/owners?lastName=&page=&size=&sort=` always returns a hand-written `OwnerPageDto`. No unpaged path remains.
Impact check: `Deployment.drawio.png` shows the Frontend and the Chatbot calling the Backend. The chatbot only
uses `/mcp` and `/api/specialties/feed`, and the Playwright suite goes through the UI. So the only consumers are
the Angular grid and the backend tests (`OwnerTest`, `AddVisitApiTest`, `OwnerSteps`,
`OwnerSearchThroughLatencyProxyTest`, `BasicAuthenticationConfigTest`).

### Q4. Which columns are sortable? — **Answered: Name and City only**
Based on the actual data:
- Address is free text ("221B Baker Street", "Hogwarts Castle").
- Telephone comes in three formats (`(0044)…`, `+44…`, `0146…`).
- Pets has only two distinct counts (1 or 2).

Sorting by any of these would mean nothing. We won't comment on the issue, to keep the ticket clean.
Name sorts by `last_name, first_name`, because users search by last name.

### Q5. Default order and the "unsorted" state? — **Answered: a**
The grid starts at Name ascending. Use `matSortDisableClear`, so a sort header only toggles between asc and desc.
Every sort ends with an `id` tiebreak, so paging is stable.

### Q6. Keep page, size and sort in the URL? — **Answered: a**
Example: `/owners?lastName=Pot&page=2&size=20&sort=city,desc`. Default values are left out of the URL.
Back from an owner's details, refresh and shared links all return to the same page.

## Suggested (not yet confirmed)

### Q7. How do search and paging interact? — **Suggested**
A new search resets to page 0 and keeps the size and sort. Changing the sort also resets to page 0.
Changing the size keeps the first visible row's page, roughly (`floor(oldPage*oldSize/newSize)`).
The search stays a "Find Owner" button submit, with no debounce. The search semantics stay unchanged:
a case-sensitive `last_name` prefix match, as today. Making it case-insensitive is a separate behaviour change.

### Q8. Invalid query parameters? — **Suggested: 400, never clamp**
- `page >= 0`.
- `size` between 1 and 100. The backend stays generic; only the UI limits it to 5/10/20.
- `sort` is `name|city` with an optional `,asc|desc`.

Anything else returns a 400 `ProblemDetail` through the existing `ExceptionControllerAdvice`. Clamping silently
hides client bugs. A page past the end returns an empty `content` with the real `totalElements`, not a 404.

### Q9. Shape of `OwnerPageDto`? — **Suggested**
`{ content: OwnerDto[], totalElements, page, size }`. The frontend gets `totalPages` from these values.
Don't serialize Spring's `PageImpl`, because its JSON shape is unstable.

### Q10. Row payload and N+1? — **Suggested: reuse `OwnerDto` + `@BatchSize`**
The grid shows pet names only, but `OwnerDto` carries pets and their visits. Reuse it to avoid a second owner
representation. Put `@BatchSize(size = 20)` on `Owner.pets` and `Pet.visits`, which gives about 4 queries per page
instead of 1 + N. Don't use a fetch join, because combining it with paging makes Hibernate page in memory
(HHH90003004). If the payload size hurts later, introduce a slim `OwnerRowDto`.

### Q11. Indexes? — **Suggested: new migration `V4__owner_list_indexes.sql`**
- `(last_name, first_name, id)` for the Name sort.
- `(city, id)` for the City sort.
- `(last_name text_pattern_ops)` for the `LIKE 'x%'` prefix search, which the default collation can't serve
  through a btree.

Verify with `EXPLAIN ANALYZE` on about 100k generated rows, run locally once, not in CI. Regenerate
`docs/generated/DB.sql`.

### Q12. Empty and error states? — **Suggested**
"No owners with last name starting with …" shows only when `totalElements == 0`. A failed request shows an error
message. Today's `*ngIf="!owners"` shows "no owners" on an error, which is a bug. Hide the paginator when the
result is empty.

### Q13. Paginator details? — **Suggested**
`MatPaginator` with `pageSizeOptions=[5,10,20]`, a default size of 10, and `showFirstLastButtons`
(at 100k owners, paging one page at a time to the end is useless). It shows the range label, e.g. "1 – 10 of 27".
Sort arrows on Name and City are always visible, so users can tell which columns sort.

### Q14. Tests? — **Suggested, TDD from the backend outward**
- **Backend:** `OwnerTest` covers paging, sort asc/desc on both columns, the `id` tiebreak, search plus paging,
  and the 400 cases. Also update the other callers listed in Q3 and the Cucumber `owners.feature`.
- **Contract:** regenerate `openapi.yaml` (`OpenApiExtractorTest`) and `api-types.ts`.
- **Frontend:** a Karma spec for the URL⇄paginator/sort sync.
- **E2E (Playwright):** go to page 2, sort by City desc, open an owner, press Back, and land on the same page
  in the same order.

### Q15. Delivery? — **Suggested**
Branch `feat/25-owners-paging` from `main`, with one PR that says "Closes #25". Regenerate the sequence diagrams
and DB docs in the same PR. The Deployment diagram stays unchanged, because no new edge was added.
