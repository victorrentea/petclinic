# Tasks

## 1. Database: reading-order collation and indexes

- [ ] 1.1 Check that `und-x-icu` exists in every PostgreSQL the app runs on (dev jar, Zonky in tests, the Docker image, Railway); verify with `select collname from pg_collation where collname = 'und-x-icu'` in each, and stop to report any that lacks it
- [x] 1.2 Add `V4__owner_directory.sql`: `first_name`, `last_name`, `city` to `COLLATE "und-x-icu"`; indexes `owners (last_name varchar_pattern_ops)`, `owners (first_name, last_name, id)`, `owners (city, id)`; verify the backend boots, `\d owners` shows the collation and the three indexes, and `select first_name from owners order by first_name` puts Łukasz between Lady and Tom

## 2. Owners API returns one page (test-first)

- [x] 2.1 Write the failing MockMvc test `OwnerDirectoryTest` (empty DB, 25 owners created by the test) for "first page by default", "last, partial page", "page past the end" and "each owner comes with their pets"; verify it fails on the current array response
- [x] 2.2 Add `OwnerPageDto` and its mapping from `Page<Owner>` in `OwnerMapper`; change `OwnerRepository` to `Page<Owner> findByLastNameStartingWith(String, Pageable)` and `listOwners` to take `page`/`size` and return `OwnerPageDto`; verify the 2.1 tests pass
- [x] 2.3 Put `@BatchSize(size = 20)` on `Owner.pets`; verify with SQL logging in a test that one page of 10 owners runs one owners query, one count query and one pets query
- [x] 2.4 Add the size-cap tests (`size=20` ok, `size=21` and `size=0` → 400), then `@Validated` + `@Min`/`@Max`; if they come back 500, map the method-validation exception to 400 in `ExceptionControllerAdvice`; verify they pass
- [x] 2.5 Add the `lastName` tests ("filter then page" totals 12, "prefix stays case-sensitive"); verify they pass

## 3. Sorting (test-first)

- [x] 3.1 Write unit tests for an `OwnerSort` parser: `name`, `city` with `asc`/`desc`/none; `address`, `telephone`, `pets`, `id`, `city,up` refused with `ValidationException`; `name` maps to first name, last name, id; verify they fail, then implement and see them pass
- [x] 3.2 Wire `sort` (default `name,asc`) into `listOwners`; add MockMvc tests for "name orders by first name first", "same first name, ordered by last name", "descending by city", "accented first names" (Lady, Łukasz, Ștefan, Tom, Wendy), "accented city" (Île-de-France, Inverness, Kraków), "address/telephone/pets/id and unknown direction → 400" and the 25-owners-in-one-city stable paging walk; verify they pass
- [x] 3.3 Regenerate `openapi.yaml` (`OpenApiExtractorTest`) and `api-types.ts` (`npm run generate:api`); verify `npm run lint:openapi` passes and the new parameters and `OwnerPageDto` appear in `openapi.yaml`
- [x] 3.4 Run the whole backend suite (`mvn test`, guardrails included); verify it is green apart from the known `OwnerSearchThroughLatencyProxyTest` failure, and that `DomainModel.puml` regenerates without drift

## 4. Existing API callers in petclinic-test

- [x] 4.1 Move `db-fixture.spec.ts`, `add-visit.dsl.ts` and `owner-search.feature.glue.ts` to the page shape (`.data.content`, `totalElements`; the glue checks its Background owners via `?lastName=`); verify those specs pass against the new backend
- [x] 4.2 Rewrite the `owner-search.feature` scenario "Searching with an empty last name lists every owner" to "lists the first page of 10 owners and the total of all owners" (still `@generate_sequence`); verify the feature passes

## 5. Owners grid pages and sorts (test-first)

- [x] 5.1 Write the Playwright spec `owner-directory.spec.ts` (creates 25 owners via the API; new paginator/header locators only in `pages/OwnersPage.ts`) for: rows per page 20 → "1 – 20 of 25", next page → "11 – 20 of 25", City header asc then desc, Address/Telephone/Pets headers don't sort, search from page 3 returns to page 1, refresh keeps page/size/sort, Back returns to page 1, "Zzzz" → "No owners found" with "Add Owner" visible; verify it fails on the current grid
- [x] 5.2 Merge `getOwners()`/`searchOwners()` into `OwnerService.getOwners(query): Observable<OwnerPage>`; update `owner.service.spec.ts`; verify `npm run test-headless` passes
- [x] 5.3 Import `MatPaginatorModule` and `MatSortModule` in `owners.module.ts`; add `matSort`, `mat-sort-header` on Name and City only and `<mat-paginator [pageSizeOptions]="[5, 10, 20]">` to the template; drive the component from `ActivatedRoute.queryParamMap` with `switchMap`, and have paginator/sort/search only `router.navigate` (page reset to 0 on search, sort and size); verify the 5.1 spec passes
- [x] 5.4 Show "No owners found", hide the paginator and keep "Add Owner" visible on an empty page; update `owner-list.component.spec.ts`; verify the Karma tests and the 5.1 empty-result scenario pass
- [x] 5.5 Run `npm run test:arch` and `npm run build`; verify both pass

## 6. Integration and acceptance at 100k

- [x] 6.1 Run the full Playwright suite on the dev stack; verify it is green, including `add-owner.spec.ts` and `visit-date-range.spec.ts`
- [x] 6.2 In a scratch database, insert 100,000 owners with `generate_series`; `EXPLAIN ANALYZE` page 0 sorted by name and a `lastName='Pot'` page; verify both use an index and finish under 50 ms, and record the plans in the PR description
- [x] 6.3 Update `ARCHITECTURE.md` or `AGENTS.md` only if they describe `GET /api/owners` as returning a list; verify `grep -rn "api/owners" *.md` shows no stale description
