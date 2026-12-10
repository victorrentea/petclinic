# Spec Delta

## Purpose

Defines how `GET /api/owners` lists owners: filtered by a last-name prefix, returned one page at a
time, in a deterministic order the client picks from a fixed set, fast at 100,000 owners.

## ADDED Requirements

### Requirement: Owner list is returned as a page
`GET /api/owners` SHALL return a JSON object `{content, totalElements, totalPages, number, size}`:
`content` holds the owners of the requested page (each with its pets), `totalElements` counts every
owner matching the filter, `number` is the 0-based page index and `size` the page size.

#### Scenario: First page of 52 owners
- **WHEN** the clinic has 52 owners and the client sends `GET /api/owners?page=0&size=10`
- **THEN** the response is 200 with 10 owners in `content`, `totalElements` 52, `totalPages` 6, `number` 0, `size` 10

#### Scenario: Last, partial page
- **WHEN** the clinic has 52 owners and the client sends `GET /api/owners?page=5&size=10`
- **THEN** `content` holds the last 2 owners

#### Scenario: Owners on a page carry their pets
- **WHEN** an owner on the requested page has two pets
- **THEN** that owner's entry in `content` lists both pets

### Requirement: Page size is one of 5, 10 or 20
The `size` parameter SHALL accept only 5, 10 or 20 and SHALL default to 10. Any other value SHALL be
rejected with 400, so that no client can request an unbounded page.

#### Scenario: Default page size
- **WHEN** the client sends `GET /api/owners` with no `size`
- **THEN** `size` in the response is 10

#### Scenario: Unsupported page size
- **WHEN** the client sends `GET /api/owners?size=100`
- **THEN** the response is 400

### Requirement: Page index defaults to the first page
The `page` parameter SHALL be 0-based and SHALL default to 0. A negative `page` SHALL be rejected with 400.

#### Scenario: No page given
- **WHEN** the client sends `GET /api/owners`
- **THEN** `number` in the response is 0

#### Scenario: Negative page
- **WHEN** the client sends `GET /api/owners?page=-1`
- **THEN** the response is 400

### Requirement: A page past the end is empty, not an error
A `page` beyond the last page SHALL return 200 with an empty `content` and the correct `totalElements`
and `totalPages`, so the client can move to the last existing page.

#### Scenario: Owner deleted while the user was on the last page
- **WHEN** 50 owners remain and the client sends `GET /api/owners?page=5&size=10`
- **THEN** the response is 200 with an empty `content`, `totalElements` 50 and `totalPages` 5

### Requirement: Sort key is chosen from a fixed set
The `sort` parameter SHALL accept only `name` or `city` and SHALL default to `name`; `dir` SHALL accept
only `asc` or `desc` and SHALL default to `asc`. Any other value SHALL be rejected with 400. The API
SHALL NOT expose entity field names or paths as sort keys.

#### Scenario: Default order
- **WHEN** the client sends `GET /api/owners` with no `sort` and no `dir`
- **THEN** owners are ordered by name ascending

#### Scenario: Unknown sort key
- **WHEN** the client sends `GET /api/owners?sort=telephone`
- **THEN** the response is 400

#### Scenario: Sort through an association is refused
- **WHEN** the client sends `GET /api/owners?sort=pets.name`
- **THEN** the response is 400

#### Scenario: Unknown direction
- **WHEN** the client sends `GET /api/owners?dir=up`
- **THEN** the response is 400

### Requirement: Sorting by name orders by last name, then first name
With `sort=name`, owners SHALL be ordered by last name, then first name, then id, all in the direction
given by `dir`.

#### Scenario: Same last name
- **WHEN** the clinic has Beatrix Potter and Harry Potter and the client sorts by `name` ascending
- **THEN** Beatrix Potter comes before Harry Potter

#### Scenario: Descending
- **WHEN** the client sends `GET /api/owners?sort=name&dir=desc`
- **THEN** the owner with the alphabetically last last name comes first

### Requirement: Sorting by city breaks ties by name
With `sort=city`, owners SHALL be ordered by city, then last name, then first name, then id, all in the
direction given by `dir`.

#### Scenario: Several owners in one city
- **WHEN** Davis and Black both live in Winnetka and the client sorts by `city` ascending
- **THEN** within Winnetka, Black comes before Davis

### Requirement: Paging is stable across identical rows
Consecutive pages of the same query SHALL together list every matching owner exactly once, even when
several owners share the same name and city.

#### Scenario: 25 identical owners across pages
- **WHEN** 25 owners are named Kevin McCallister and live in Winnetka, and the client walks every page of size 10 sorted by `name`
- **THEN** each of the 25 owners appears on exactly one page

### Requirement: Names and cities compare linguistically
Sorting SHALL compare last name, first name and city by a linguistic (ICU) collation, so that letters
with diacritics sort next to their base letter rather than after `Z`.

#### Scenario: Diacritic in a last name
- **WHEN** the clinic has owners Śliwiński, Tremaine and Wensleydale and the client sorts by `name` ascending
- **THEN** the order is Śliwiński, Tremaine, Wensleydale

### Requirement: Last-name filter combines with paging and sorting
The `lastName` parameter SHALL keep filtering owners by a case-sensitive prefix of the last name;
`totalElements` and `totalPages` SHALL count only the matching owners.

#### Scenario: Filtered page
- **WHEN** 3 owners have a last name starting with `Dav` and the client sends `GET /api/owners?lastName=Dav&size=5`
- **THEN** `content` holds those 3 owners and `totalElements` is 3

#### Scenario: Case-sensitive prefix
- **WHEN** the client sends `GET /api/owners?lastName=dav`
- **THEN** owners named Davis are not listed

### Requirement: A page is served without scanning every owner
With 100,000 owners, serving a page for each sort key and direction, and for a last-name prefix filter,
SHALL read owners in the requested order from an index rather than reading and sorting the whole table;
loading the pets of a page SHALL take a bounded number of queries, independent of the page size.

#### Scenario: Sorted page at 100,000 owners
- **WHEN** the database holds 100,000 owners and a page sorted by `city` descending is requested
- **THEN** the query plan uses an index scan and no full sort of the owners table

#### Scenario: Prefix search at 100,000 owners
- **WHEN** the database holds 100,000 owners and the client filters by `lastName=Mc`
- **THEN** the query plan finds the matching owners through an index

#### Scenario: Pets of a page
- **WHEN** a page of 20 owners is served
- **THEN** their pets are loaded with one query, not one per owner
