# Spec Delta

## Purpose

Lets clinic staff find an owner among ~100,000 by browsing a paginated, sortable list filtered by last name. No
single request or screen ever loads every owner.

## ADDED Requirements

### Requirement: Owner list is always paginated
The owner list API SHALL return a single page per request: the owners on that page, the total number of matching
owners, the zero-based page index and the page size. It SHALL NOT offer any way to list all owners in one response.
The default is page 0 with size 10.

#### Scenario: First page by default
- **WHEN** a client requests the owner list with no paging parameters and 27 owners exist
- **THEN** the response holds 10 owners, `totalElements` 27, `page` 0 and `size` 10

#### Scenario: Last partial page
- **WHEN** a client requests page 2 with size 10 and 27 owners exist
- **THEN** the response holds 7 owners and `totalElements` 27

#### Scenario: Page past the end
- **WHEN** a client requests page 5 with size 10 and 27 owners exist
- **THEN** the response is 200 with no owners and `totalElements` 27

### Requirement: Paging parameters are validated
The owner list API SHALL reject a request with 400 and a problem detail when `page` is negative, when `size` is
outside 1..100, or when `sort` is not `name` or `city` with an optional `asc` or `desc` direction. It SHALL NOT
clamp or ignore invalid values.

#### Scenario: Size too large
- **WHEN** a client requests size 101
- **THEN** the response is 400

#### Scenario: Negative page
- **WHEN** a client requests page -1
- **THEN** the response is 400

#### Scenario: Unsupported sort column
- **WHEN** a client requests sort `telephone`
- **THEN** the response is 400

### Requirement: Owners are sortable by name or city
The owner list API SHALL sort by `name`, meaning last name then first name, or by `city`, ascending or descending.
The default sort is name ascending. Owners that tie on the sort key SHALL be ordered by id, so consecutive pages
never repeat or skip an owner.

#### Scenario: Default order
- **WHEN** a client requests the owner list without `sort`
- **THEN** owners are ordered by last name, then first name, ascending

#### Scenario: City descending
- **WHEN** a client requests sort `city,desc`
- **THEN** owners are ordered by city from Z to A

#### Scenario: Stable paging over ties
- **WHEN** 4 owners live in London and a client pages through them sorted by city with size 1
- **THEN** each of the 4 owners appears on exactly one page

### Requirement: Last-name filter combines with paging
The owner list API SHALL keep filtering by a case-sensitive last-name prefix. Paging and sorting apply to the
filtered set, and the total counts only matching owners.

#### Scenario: Filtered total
- **WHEN** a client requests `lastName=Pot` with size 1 and two owners named Potter exist
- **THEN** the response holds 1 owner and `totalElements` 2

### Requirement: Grid offers page sizes 5, 10 and 20
The Owners grid SHALL show a paginator offering page sizes 5, 10 and 20, defaulting to 10. It SHALL show the range
of displayed rows out of the total and have first-page and last-page controls.

#### Scenario: Change page size
- **WHEN** the user picks page size 20 on the Owners grid
- **THEN** up to 20 owners are shown and the range label reflects the new size

### Requirement: Grid sorts by Name and City only
The Owners grid SHALL let the user sort by the Name and City columns, toggling between ascending and descending.
It SHALL always have an active sort. Address, Telephone and Pets SHALL NOT be sortable.

#### Scenario: Toggle City sort
- **WHEN** the user clicks the City header twice
- **THEN** the grid is sorted by city descending

#### Scenario: Non-sortable column
- **WHEN** the user clicks the Telephone header
- **THEN** the order of the rows does not change

### Requirement: Grid state survives navigation
The Owners grid SHALL reflect the last-name filter, page, size and sort in the browser URL, leaving out default
values. Opening that URL SHALL restore the same view.

#### Scenario: Back from owner details
- **WHEN** the user is on page 2 sorted by city descending, opens an owner, and navigates back
- **THEN** the grid shows page 2 sorted by city descending

#### Scenario: Clean default URL
- **WHEN** the user opens the Owners grid without changing anything
- **THEN** the URL has no paging or sort parameters

### Requirement: Changing search, size or sort returns to a valid page
The Owners grid SHALL return to the first page when the last-name filter or the sort changes. When the page size
changes, it SHALL show the page that contains the previously first visible row.

#### Scenario: New search resets page
- **WHEN** the user is on page 3 and searches for another last name
- **THEN** the grid shows page 1 of the new results, keeping size and sort

#### Scenario: Size change keeps position
- **WHEN** the user is on page 3 with size 5 (rows 11–15) and picks size 10
- **THEN** the grid shows page 2 with size 10 (rows 11–20)

### Requirement: Empty and error states are distinct
The Owners grid SHALL show a "no owners" message only when the result is empty, and SHALL hide the paginator then.
When loading fails, it SHALL show an error message rather than the "no owners" message.

#### Scenario: No match
- **WHEN** the user searches for a last name no owner has
- **THEN** a "no owners" message is shown and no paginator is shown

#### Scenario: Backend failure
- **WHEN** the owner list request fails
- **THEN** an error message is shown and the "no owners" message is not shown
