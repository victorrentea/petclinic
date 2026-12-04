# Tasks

## 1. Backend: paged, sorted owner list (TDD)

- [x] 1.1 In `OwnerTest`, write failing tests for every API scenario in `specs/owner-list/spec.md`: default page,
  last partial page, page past the end, 400 for size 101, page -1 and sort `telephone`, the default name order,
  `city,desc`, the stable `id` tiebreak across ties, and `lastName` plus paging. Verify they fail with
  `mvn test -Dtest=OwnerTest`.
- [x] 1.2 Add `OwnerSort`, which parses `name|city[,asc|desc]`, builds a `Sort` with the `id` tiebreak, and throws
  `ValidationException` otherwise. Verify with the 1.1 sort tests.
- [x] 1.3 Add `OwnerPageDto` and a mapping in `OwnerMapper`. Change
  `OwnerRepository.findByLastNameStartingWith` to `(String, Pageable): Page<Owner>`. Change `listOwners` to take
  validated `page`/`size`/`sort` (`@Min`/`@Max`, `@Validated`). Verify that `mvn test -Dtest=OwnerTest` passes.
- [x] 1.4 Add `@BatchSize(size = 20)` to `Owner.pets` and `Pet.visits`. In `OwnerTest`, assert that the number of
  queries for one page doesn't grow with the page size (Hibernate statistics or the existing query-count helper,
  if there is one).
- [x] 1.5 Update the other callers of `GET /api/owners`: `AddVisitApiTest`, `OwnerSearchThroughLatencyProxyTest`,
  `BasicAuthenticationConfigTest`, `OwnerSteps` and the `owners.feature` steps, which read `content` instead of
  a JSON array. Verify that `mvn test` passes.

## 2. Database indexes

- [x] 2.1 Add `V4__owner_list_indexes.sql` with `owners(last_name, first_name, id)`, `owners(city, id)` and
  `owners(last_name text_pattern_ops)`. Verify that the backend boots and `mvn test` passes.
- [x] 2.2 Run once locally on about 100k generated owners: `EXPLAIN ANALYZE` the name/city asc/desc page queries and
  the `lastName` prefix query. Verify each uses an index scan and record the plans in `design.md`.
- [x] 2.3 Regenerate `petclinic-backend/docs/generated/DB.sql` (and `DomainModel.puml` if it changes). Verify that
  the guardrail tests pass.

## 3. Contract

- [x] 3.1 Regenerate `openapi.yaml` through `OpenApiExtractorTest`, then run `npm run generate:api` for
  `api-types.ts`. Verify that `listOwners` declares `page`, `size`, `sort` and the `OwnerPageDto` response, and that
  `git diff` shows only those changes.

## 4. Frontend grid (TDD)

- [x] 4.1 Delete the leftover `owners/owner-page.ts`. Add `OwnerService.getOwners({lastName, page, size, sort})`,
  which returns the generated `OwnerPageDto` type and rethrows errors. Cover it in `owner.service.spec.ts`
  (query string built, defaults left out). Verify with `npm run test-headless`.
- [x] 4.2 In `owner-list.component.spec.ts`, write failing specs for:
  - the URL → request mapping
  - a search resetting the page to 0
  - a sort change resetting the page to 0
  - a size change keeping the position (page 3, size 5 → page 2, size 10)
  - defaults left out of the URL
  - the "no owners" message only on an empty result, with the paginator hidden
  - an error message on failure
- [x] 4.3 Import `MatPaginatorModule` and `MatSortModule` in `OwnersModule`. Implement the component, with
  `queryParamMap` + `switchMap` and navigate-only user actions. Implement the template: `matSort` on Name and City
  with `matSortDisableClear` and default Name asc, plus `mat-paginator` with `[5,10,20]`, default 10 and
  `showFirstLastButtons`. Verify that the 4.2 specs pass and that `npm run test:arch` passes.

## 5. End-to-end and docs

- [x] 5.1 Update the Playwright `owner-search.feature`. Rewrite "every owner in the clinic is listed" so it checks
  the first page plus the total in the range label, because the grid can no longer show every owner. Verify it passes.
- [x] 5.2 Add a Playwright scenario: go to page 2, sort by City desc, open an owner, press Back, and check you're on
  the same page in the same order. Add a second scenario: Telephone is not sortable. Verify both pass.
- [x] 5.3 Regenerate the sequence diagrams from traces (the `@generate_sequence` scenario). Check that
  `DeploymentDiagramTest` is still green with no diagram edit.
- [x] 5.4 Update `AGENTS.md` if any knowledge drifted (e.g. the API Endpoints section noting that `/api/owners` is
  paged). Open the PR from `feat/25-owners-paging` with "Closes #25". Verify that CI is green.
