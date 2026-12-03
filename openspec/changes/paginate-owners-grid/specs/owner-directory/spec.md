# Spec Delta

## Purpose

Lets clinic staff find owners among up to ~100,000 of them: filter by last name, sort by a
column and move through the result one page at a time, over the API and in the Owners grid.

## ADDED Requirements

### Requirement: Owners are listed one page at a time
`GET /api/owners` SHALL return one page of owners as `{content, totalElements, totalPages,
number, size}`, where `content` holds the owners of that page with their pets, `number` is the
0-based page index and `totalElements` counts every owner matching the filter. Without
parameters it SHALL return page 0 with 10 owners sorted by name ascending.

#### Scenario: First page by default
- **WHEN** 25 owners exist and a client calls `GET /api/owners`
- **THEN** the response holds 10 owners, `number` 0, `size` 10, `totalElements` 25 and `totalPages` 3

#### Scenario: Last, partial page
- **WHEN** 25 owners exist and a client calls `GET /api/owners?page=2&size=10`
- **THEN** the response holds the 5 remaining owners

#### Scenario: Page past the end
- **WHEN** 25 owners exist and a client calls `GET /api/owners?page=9&size=10`
- **THEN** the response is 200 with an empty `content` and `totalElements` 25

#### Scenario: Each owner comes with their pets
- **WHEN** an owner on the page has two pets
- **THEN** that owner's entry in `content` lists both pets

### Requirement: Page size is capped
The page size SHALL be between 1 and 20. A request outside that range SHALL be refused with
400 and nothing listed.

#### Scenario: Largest allowed page
- **WHEN** a client calls `GET /api/owners?size=20`
- **THEN** the response holds at most 20 owners

#### Scenario: Page too large
- **WHEN** a client calls `GET /api/owners?size=21`
- **THEN** the response is 400

#### Scenario: Empty page size
- **WHEN** a client calls `GET /api/owners?size=0`
- **THEN** the response is 400

### Requirement: Owners can be sorted by name or by city
`sort` SHALL accept `name` or `city`, followed by `,asc` or `,desc` (ascending when omitted).
`name` SHALL order by first name, then last name. Any other field or direction SHALL be
refused with 400: addresses and telephone numbers are free-format text whose order means
nothing, and pets are a list.

#### Scenario: Sort by name orders by first name first
- **WHEN** owners "Beatrix Potter", "Harry Potter" and "Albus Dumbledore" exist and a client calls `GET /api/owners?sort=name,asc`
- **THEN** they come in the order Albus Dumbledore, Beatrix Potter, Harry Potter

#### Scenario: Same first name, ordered by last name
- **WHEN** owners "Harry Potter" and "Harry Dresden" exist and a client sorts by `name,asc`
- **THEN** Harry Dresden comes before Harry Potter

#### Scenario: Descending sort by city
- **WHEN** a client calls `GET /api/owners?sort=city,desc`
- **THEN** owners come in descending order of city

#### Scenario: Column that cannot be sorted
- **WHEN** a client calls `GET /api/owners` with `sort=address`, `sort=telephone`, `sort=pets` or `sort=id`
- **THEN** the response is 400

#### Scenario: Unknown direction
- **WHEN** a client calls `GET /api/owners?sort=city,up`
- **THEN** the response is 400

### Requirement: Names and cities sort in reading order
Sorting by name or city SHALL follow language-aware alphabetical order: accented and
non-Latin letters sort next to their base letter, and capitals do not sort before all
lower-case letters.

#### Scenario: Accented first names
- **WHEN** owners named Wendy, Łukasz, Lady, Ștefan and Tom exist and a client sorts by `name,asc`
- **THEN** they come in the order Lady, Łukasz, Ștefan, Tom, Wendy

#### Scenario: Accented city
- **WHEN** owners live in "Inverness", "Île-de-France" and "Kraków" and a client sorts by `city,asc`
- **THEN** they come in the order Île-de-France, Inverness, Kraków

### Requirement: Paging is stable when sort values tie
Owners with equal values in the sorted column SHALL always come in the same order, by owner
id, so that walking the pages lists every owner exactly once.

#### Scenario: Many owners in one city
- **WHEN** 25 owners all live in the same city and a client reads pages 0, 1 and 2 of size 10 sorted by `city`
- **THEN** the three pages together list each of the 25 owners exactly once

### Requirement: Filtering by last name prefix still applies
`lastName` SHALL keep filtering owners whose last name starts with it, case-sensitively, and
paging, sorting and `totalElements` SHALL apply to the filtered result.

#### Scenario: Filter then page
- **WHEN** 12 owners are named Potter, 13 are not, and a client calls `GET /api/owners?lastName=Pot&size=5`
- **THEN** the response holds 5 Potters and `totalElements` is 12

#### Scenario: Prefix stays case-sensitive
- **WHEN** a client calls `GET /api/owners?lastName=pot`
- **THEN** no Potter is listed

### Requirement: The Owners grid pages and sorts
The Owners grid SHALL show a paginator offering 5, 10 or 20 rows per page (10 by default) with
the range and total, for example "1 – 10 of 25". The Name and City headers SHALL sort on
click, toggling direction; the Address, Telephone and Pets headers SHALL not sort.

#### Scenario: Change rows per page
- **WHEN** 25 owners exist and the user picks 20 rows per page
- **THEN** the grid shows 20 owners and reads "1 – 20 of 25"

#### Scenario: Next page
- **WHEN** 25 owners exist, the grid shows 10 rows per page and the user goes to the next page
- **THEN** the grid shows owners 11 to 20 and reads "11 – 20 of 25"

#### Scenario: Sort by a column header
- **WHEN** the user clicks the City header, then clicks it again
- **THEN** owners are listed by city ascending, then by city descending

#### Scenario: Address, Telephone and Pets are not sortable
- **WHEN** the user clicks the Address, the Telephone or the Pets header
- **THEN** the order of the owners does not change

### Requirement: The grid returns to the first page when the query changes
Searching, sorting or changing the page size SHALL show the first page of the new result.

#### Scenario: Search from a later page
- **WHEN** the user is on page 3 and searches for last name "Potter"
- **THEN** the grid shows the first page of the Potters

#### Scenario: Re-sort from a later page
- **WHEN** the user is on page 2 and clicks the City header
- **THEN** the grid shows the first page sorted by city

### Requirement: The grid state is kept in the URL
The page, page size, sort and last-name filter SHALL be reflected in the `/owners` URL, and
opening such a URL SHALL show that same page.

#### Scenario: Refresh keeps the page
- **WHEN** the user is on page 2 of 5 rows sorted by city descending and reloads the browser
- **THEN** the grid shows page 2 of 5 rows sorted by city descending

#### Scenario: Back returns to the previous page
- **WHEN** the user goes from page 1 to page 2, then presses the browser's Back button
- **THEN** the grid shows page 1

### Requirement: An empty result says so
When no owner matches, the grid SHALL read "No owners found", hide the paginator and still
offer "Add Owner".

#### Scenario: Search that matches nobody
- **WHEN** the user searches for last name "Zzzz"
- **THEN** the grid reads "No owners found", no paginator is shown and "Add Owner" is visible
