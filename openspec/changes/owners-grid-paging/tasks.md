# Tasks

## 1. Schema: collation and sort indexes (D1, D2)

- [x] 1.1 Write `db/migration/V4__owners_sort_indexes.sql`. It sets `COLLATE "und-x-icu"` on `owners.first_name/last_name/city` and adds `CREATE INDEX IF NOT EXISTS` on `(last_name, first_name, id)` and `(city, id)`. Verify: `mvn test -Dtest=StartingDatabaseTest,JpaMatchesDBSchemaTest` is green under Zonky, which proves Zonky's Postgres has ICU; if not, stop and apply the fallback in design Risks.
- [x] 1.2 Read the names of the indexes added by hand in the dev DB (`\di owners*` against `./start-database.sh`'s Postgres). If they differ from V4's, add `DROP INDEX IF EXISTS <old>` to V4. Verify: once V4 has run on the dev DB, `\di owners*` lists exactly the two V4 indexes and the primary key.
- [x] 1.3 Regenerate `petclinic-backend/docs/generated/DB.sql` with `DbSchemaExtractorTest`. Verify: the diff shows only the collations and the two new indexes.
- [x] 1.4 Measure on 100k generated owners (a scratch script, not committed): run `EXPLAIN ANALYZE` on the deepest name page, the deepest city ▼ page and `COUNT(*) WHERE last_name LIKE 'Mc%'`. Verify: record the plans and timings in the PR description. All three use an index scan and no `Sort` node. If the count takes more than 50 ms, add the `text_pattern_ops` prefix index to V4 and measure again.

## 2. Backend API: paged, sorted, validated listing (D3, D4)

- [x] 2.1 In `OwnerTest`, write the failing API tests, one per scenario in the spec's API requirements: default page, page 1 size 5, sort by name with the `id` tiebreaker across 7 identical "Kevin McCallister" rows on 2 pages, city in both directions, case and accents next to each other, the filtered total, no match, an empty page past the end, and 400 for `sort=address`, `direction=up`, `size=7`, `size=100000`, `page=-1`. Verify: they compile and fail for the expected reason.
- [x] 2.2 Add the record `OwnerPageDto(content, totalElements)`, the enum `OwnerSort` (name and city mapped to a Spring `Sort` that always ends with `id`), `OwnerRepository.findByLastNameStartingWith(String, Pageable)` returning `Page<Owner>`, and the new `listOwners` signature, with the allow-list checks throwing `ValidationException`. Remove the unbounded `List` overload if nothing else calls it. Verify: all of `OwnerTest` is green.
- [x] 2.3 Update the other callers of `GET /api/owners` to read `content`: `AddVisitApiTest`, `OwnerSearchThroughLatencyProxyTest`, `BasicAuthenticationConfigTest`, `OwnerSteps` and `owners.feature`. Verify: `mvn test` is green.
- [x] 2.4 Update the `@ApiResponse` schema and `ApiExamples.OWNERS` to the page shape. Document the four new parameters with their allowed values. Then regenerate `openapi.yaml` with `OpenApiExtractorTest`. Verify: `npm run lint:openapi` passes and the `openapi.yaml` diff shows only `/api/owners` changing.

## 3. Backend: a fixed number of queries per page (D5)

- [x] 3.1 Write `OwnerPageQueryCountTest`: 20 owners × 2 pets × 1 visit, with Hibernate `Statistics` turned on for this test only. It asserts the same `getPrepareStatementCount()` for `size=5` and `size=20`, and pins that number. Verify: it fails today (1 + N + M statements).
- [x] 3.2 Add `@BatchSize` on `Owner.pets` and `Pet.visits`. Verify: `OwnerPageQueryCountTest` is green, `mvn test` is green, and `DomainModelExtractorTest` / `ConceptualModelDiagramTest` show no drift.

## 4. Frontend: service and paging state in the URL (D6)

- [x] 4.1 Run `npm run generate:api`. Trim `owner-page.ts` to `{content, totalElements}`, or replace it with the generated type. Change `OwnerService.searchOwners({lastName, page, size, sort, direction})` to return `Observable<OwnerPage>`, and delete `getOwners()` once it has no callers. Update `owner.service.spec.ts`. Verify: `npm run test-headless -- --include='**/owner.service.spec.ts'` is green.
- [x] 4.2 In `owner-list.component.spec`, write the failing Karma tests: a `queryParamMap` emission calls the service with a 0-based page; sort, size and search navigate with page 1; paging keeps sort and filter; clearing the sort returns to Name ▲; an empty page with `totalElements > 0` navigates to the last page with `replaceUrl`; and a response to a superseded request is dropped. Verify: they fail.
- [x] 4.3 Rewrite `OwnerListComponent`. The URL is the only state, read through `queryParamMap` with `switchMap`. Events call only `router.navigate(... merge)`. The search box is filled from the URL. Verify: the Karma tests from 4.2 are green, `npm run test:arch` is green, and `npm run build` succeeds.
- [x] 4.4 Template and module: import `MatSortModule` and `MatPaginatorModule` into `OwnersModule`. Put `matSort` on the Bootstrap table and `mat-sort-header` on Name and City only. Add `<mat-paginator [pageSizeOptions]="[5,10,20]">` under the table and keep the "No owners…" message for a total of 0. Verify: in `./start-frontend.sh`, sorting shows the arrows, the paginator works, and the table keeps its striped Bootstrap look.

## 5. End to end and docs

- [x] 5.1 In `petclinic-test`, rewrite `owner-search.feature`'s "every owner in the clinic is listed" so it asserts that the paginator's total equals the clinic's owner count, and update `OwnersPage.ts`. Add one Playwright happy path: sort by City ▼, pick 5 rows, go to page 2, open an owner, press Back, and land on the same page and URL. Verify: `./start-tests.sh`, or the package's Playwright run, is green against the full stack.
- [x] 5.2 Update `AGENTS.md` (the Owners endpoint line: paged, `sort=name|city`, size 5/10/20) and `ARCHITECTURE.md` if it describes owner loading. Mark `Q&A.md` #7–#18 as decided, and correct its "already in the schema" fact. Verify: `AGENTS.md` stays under 200 lines.
- [ ] 5.3 Full run: `mvn test` in `petclinic-backend`, `npm run test-headless` in `petclinic-frontend`, and the Playwright suite. Then a demo pass on the seed (26 owners: 6 pages at 5, 2 at 20). Verify: all green, and the demo matches every grid scenario in the spec.
