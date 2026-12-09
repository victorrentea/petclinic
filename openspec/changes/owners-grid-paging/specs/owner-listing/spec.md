# Spec Delta

## Purpose

Lets clinic staff browse a large set of owners one page at a time, sorted by name or city and
filtered by last name, without the server or the browser ever holding the whole list.

## ADDED Requirements

### Requirement: Owners are listed one page at a time
`GET /api/owners` SHALL return a single page as `{content, totalElements}`. `content` holds the
owners on the requested page and `totalElements` counts every owner matching the filter. The
request takes `page` (0-based, default 0) and `size` (default 10).

#### Scenario: Default page
- **WHEN** a client calls `GET /api/owners` with no parameters and 26 owners exist
- **THEN** the response is 200 with 10 owners in `content` and `totalElements` = 26

#### Scenario: Second page of size 5
- **WHEN** a client calls `GET /api/owners?page=1&size=5` and 26 owners exist
- **THEN** `content` holds owners 6–10 of the default order and `totalElements` = 26

### Requirement: Page size is 5, 10 or 20
The API SHALL accept only 5, 10 or 20 as `size`. Any other size, or a negative `page`, SHALL be
rejected with 400.

#### Scenario: Unsupported size
- **WHEN** a client calls `GET /api/owners?size=7`
- **THEN** the response is 400 with a problem-detail body naming the allowed sizes

#### Scenario: Oversized request
- **WHEN** a client calls `GET /api/owners?size=100000`
- **THEN** the response is 400 and no owners are loaded

#### Scenario: Negative page
- **WHEN** a client calls `GET /api/owners?page=-1`
- **THEN** the response is 400

### Requirement: Owners sort by name or city only
The API SHALL accept `sort` = `name` or `city` (default `name`) and `direction` = `asc` or `desc`
(default `asc`). Sorting by `name` SHALL order by last name, then first name. Sorting by `city`
SHALL order by city. Text sorts SHALL be case- and accent-aware: a variant sorts next to its base
letter, not after "Z". Any other `sort` or `direction`
value SHALL be rejected with 400, never 500.

#### Scenario: Default order is by name ascending
- **WHEN** owners "Anna Zed", "Bob Adams" and "Al Adams" exist and a client lists them with no sort
- **THEN** they come back as Al Adams, Bob Adams, Anna Zed

#### Scenario: Sort by city descending
- **WHEN** a client calls `GET /api/owners?sort=city&direction=desc`
- **THEN** owners come back in descending city order

#### Scenario: Case and accents do not split the order
- **WHEN** owners living in "Édam", "edam" and "Fargo" are sorted by city ascending
- **THEN** the two Edam spellings are adjacent and both come before Fargo

#### Scenario: Unsortable column rejected
- **WHEN** a client calls `GET /api/owners?sort=address` (or `telephone`, `pets`, `lastName`)
- **THEN** the response is 400 and the problem detail lists `name` and `city` as the allowed values

#### Scenario: Bad direction rejected
- **WHEN** a client calls `GET /api/owners?direction=up`
- **THEN** the response is 400

### Requirement: Paging is stable across ties
Every sort SHALL end with the owner id as the final tiebreaker, so walking the pages in order
returns each matching owner exactly once.

#### Scenario: Identical names split across two pages
- **WHEN** 7 owners are all named "Kevin McCallister" and a client reads them sorted by name with `size=5`, page 0 then page 1
- **THEN** the two pages together hold all 7 ids once each, in ascending id order

### Requirement: Last-name filter applies before paging
The `lastName` parameter SHALL keep its current meaning, a case-sensitive prefix of the last name.
It SHALL be applied in the same query as sorting and paging, so `totalElements` counts only the
matching owners.

#### Scenario: Filtered total
- **WHEN** 12 of 26 owners have a last name starting with "Pot" and a client calls `GET /api/owners?lastName=Pot&size=5`
- **THEN** `content` holds 5 owners whose last names all start with "Pot" and `totalElements` = 12

#### Scenario: No match
- **WHEN** a client calls `GET /api/owners?lastName=Zzzz`
- **THEN** the response is 200 with an empty `content` and `totalElements` = 0

### Requirement: A page past the end is empty, not an error
A request for a page beyond the last one SHALL return 200 with an empty `content` and the real
`totalElements`.

#### Scenario: Stale page after deletes
- **WHEN** 12 owners match and a client requests `page=5&size=5`
- **THEN** the response is 200 with `content` = [] and `totalElements` = 12

### Requirement: A page costs a fixed number of queries
Serving one page, with each owner's pets and each pet's visits, SHALL run the same number of SQL
statements whether the page holds 5, 10 or 20 owners. The server SHALL never load more owners
than the requested page holds.

#### Scenario: Statement count independent of page size
- **WHEN** 20 owners with 2 pets each and 1 visit per pet exist, and a client requests `size=5`, then `size=20`
- **THEN** both requests run the same number of SQL statements

### Requirement: Grid headers sort by Name and City only
The owners grid SHALL show Name, Address, City, Telephone and Pets. Only the Name and City headers
SHALL be clickable to sort. Clicking cycles ascending, descending, then back to the default order
(Name ▲). Name is still shown as "first last".

#### Scenario: Default arrow
- **WHEN** a user opens the owners page
- **THEN** the Name header shows ▲ and rows are ordered by last name, then first name

#### Scenario: Third click resets to Name ascending
- **WHEN** a user clicks the City header three times
- **THEN** the grid is back to Name ▲

#### Scenario: Other headers are inert
- **WHEN** a user clicks the Address, Telephone or Pets header
- **THEN** nothing is requested and the order does not change

### Requirement: Grid paginates with 5, 10 or 20 rows
The owners grid SHALL show a paginator offering 5, 10 or 20 rows per page (default 10), the total
number of matching owners, and next and previous controls. If the requested page comes back empty
while owners still match, the grid SHALL jump to the last page that exists.

#### Scenario: Switch to 5 rows
- **WHEN** a user picks 5 rows per page
- **THEN** the grid shows at most 5 owners and the paginator's total is unchanged

#### Scenario: Landing past the end
- **WHEN** the grid asks for page 4 of size 5 and only 12 owners match
- **THEN** it shows page 3 (the last), holding owners 11–12

### Requirement: Search, sort or size change returns to page 1
A new last-name search, a sort change or a page-size change SHALL reset the grid to its first page.
Only the paginator's page navigation keeps the current page. When several requests overlap, only
the latest one SHALL fill the grid.

#### Scenario: Sort change resets page
- **WHEN** a user on page 3 clicks the City header
- **THEN** the grid shows page 1 sorted by City ▲

#### Scenario: Search resets page
- **WHEN** a user on page 2 searches for "Pot"
- **THEN** the grid shows page 1 of the owners whose last name starts with "Pot"

#### Scenario: Slow earlier response is discarded
- **WHEN** a user changes the sort while the previous page request is still in flight
- **THEN** only the response to the latest request is rendered

### Requirement: Grid state lives in the URL
The grid's last-name filter, sort, direction, page and size SHALL be kept in the owners page's URL
query string. Opening that URL SHALL restore the same grid. Parameters at their default value MAY
be omitted.

#### Scenario: Back returns to the same page
- **WHEN** a user sorted by City ▼ with 5 rows, on page 2, opens an owner and presses Back
- **THEN** the grid again shows page 2, 5 rows, sorted by City ▼

#### Scenario: Shared link
- **WHEN** a colleague opens `/owners?lastName=Pot&sort=city&direction=desc&page=2&size=20`
- **THEN** the search box shows "Pot" and the grid shows the 2nd page (rows 21–40), sorted by City ▼

#### Scenario: Page number in the URL counts from 1
- **WHEN** the grid shows its first page
- **THEN** the URL carries `page=1` or no `page` at all, never `page=0`
