# Tasks

## 1. Database: ICU collation and indexes

- [x] 1.1 Confirm `und-x-icu` exists on both the dev DB and the Zonky test DB (`SELECT collname FROM pg_collation WHERE collname = 'und-x-icu'`); if missing on Zonky, stop and report before writing the migration
- [ ] 1.2 Write `petclinic-backend/src/main/resources/db/migration/V4__owners_paging.sql`: set `last_name`, `first_name`, `city` to `COLLATE "und-x-icu"`, then create `(last_name, first_name, id)`, `(city, last_name, first_name, id)` and `(last_name text_pattern_ops)`; verify the backend boots on a reset dev DB and `\d owners` shows the collation and the three indexes
- [x] 1.3 Regenerate the schema guardrail outputs (`DbSchemaExtractorTest`, `JpaMatchesDBSchemaTest`) and verify both pass

## 2. Backend: paged, sorted `GET /api/owners` (TDD in `OwnerTest`)

- [x] 2.1 Write failing `OwnerTest` cases for the page shape and defaults (`size` 10, `page` 0, name asc), the last partial page, and the past-the-end page returning empty `content` with correct totals
- [x] 2.2 Add `OwnerPageDto` record and change `OwnerRepository` to `Page<Owner> findByLastNameStartingWith(String, Pageable)`; make `listOwners` return `OwnerPageDto`; verify 2.1 passes
- [x] 2.3 Write failing tests for `sort=name|city` × `dir=asc|desc`, the City tie-break by name, and the 25-identical-owners page walk listing each owner exactly once; add the `OwnerSortKey` / `SortDirection` enums with their `Sort` (D1); verify they pass
- [x] 2.4 Write a failing test that `Śliwiński, Tremaine, Wensleydale` come back in that order sorted by name; verify it passes on the `V4` collation
- [x] 2.5 Write failing tests for 400 on `size=100`, `page=-1`, `sort=telephone`, `sort=pets.name`, `dir=up`; add `size ∈ {5,10,20}` / `@Min(0)` validation and a `MethodArgumentTypeMismatchException` → 400 handler in `ExceptionControllerAdvice` (D2); verify they pass and the catch-all 500 test in `ExceptionControllerAdviceTest` still passes
- [x] 2.6 Write a failing test that `lastName=Dav&size=5` returns only matching owners with `totalElements` counting only them, and `lastName=dav` matches nobody; verify it passes
- [x] 2.7 Add `@BatchSize(size = 20)` on `Owner.pets`; verify with a test counting statements (Hibernate statistics) that a page of 20 owners with pets loads pets in one query
- [x] 2.8 Update `@Operation`/`@ApiResponse` on `listOwners` and `ApiExamples.OWNERS` to the page shape, run `OpenApiExtractorTest` to regenerate `openapi.yaml`, and verify the diff shows `OwnerPageDto` plus the `page/size/sort/dir` params
- [x] 2.9 Adapt the other tests reading the list as an array (`AddVisitApiTest`, `OwnerSteps` + `owners.feature`, `OwnerSearchThroughLatencyProxyTest`, `BasicAuthenticationConfigTest`) to read `content`; verify `mvn test` is green

## 3. Backend: scale check at 100,000 owners

- [ ] 3.1 Add `OwnerListQueryPlanTest`: insert 100k owners via `generate_series`, `ANALYZE`, `EXPLAIN` the SQL Hibernate emits for name/city × asc/desc and for `lastName=Mc`; verify each plan uses an index scan and none sorts a sequential scan of `owners`

## 4. Frontend: service and contract types

- [ ] 4.1 Regenerate `src/app/generated/api-types.ts` from the new `openapi.yaml` and verify `npm run build` compiles
- [x] 4.2 Replace `getOwners()`/`searchOwners()` in `OwnerService` with `getOwnerPage({lastName, page, size, sort, dir}): Observable<OwnerPage>`; verify with an `HttpTestingController` spec that it calls `/api/owners` with exactly those query params

## 5. Frontend: Owners grid with paginator, sort and URL state (TDD in `owner-list.component.spec.ts`)

- [x] 5.1 Import `MatPaginatorModule` and `MatSortModule` in `OwnersModule`; verify `npm run test:arch` still passes
- [x] 5.2 Write failing specs: query params drive the request (defaults page 0, size 10, name asc); a search, a sort change and a size change each navigate with `page=0`; a paginator move navigates to that page; a newer query's response is never overwritten by an older one
- [x] 5.3 Rework `OwnerListComponent` per D8 (`queryParamMap` → `switchMap` → `getOwnerPage`; actions only `router.navigate`); add `mat-paginator` (`[5,10,20]`) and `matSort` on Name and City only, `matSortDisableClear`, and the Name header tooltip; verify 5.2 passes
- [x] 5.4 Write a failing spec that a response past the end navigates to `totalPages - 1` with `replaceUrl`, and one that an empty result shows "No owners with last name starting with X"; implement both; verify `npm run test-headless` is green
- [ ] 5.5 Run the app (`./start-database.sh`, `./start-backend.sh`, `./start-frontend.sh`) and verify by hand: paging through 52 owners, both sorts both ways, refresh and Back keep the position, Address/Telephone/Pets headers do nothing

## 6. End-to-end and docs

- [ ] 6.1 Extend Playwright `petclinic-test/src/owner-search.feature` (+ glue and page object) with paging, sorting and URL-restore scenarios, and adapt the genseq specs hitting `/api/owners`; verify the Playwright suite is green
- [x] 6.2 Update the API section of `AGENTS.md` to mention `GET /api/owners` is paged/sorted (`page,size,sort,dir`), and verify AGENTS.md stays under 200 lines
