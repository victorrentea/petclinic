# Spec Delta

## Purpose

Defines how the Owners screen lets a user page through, sort and search owners, and how it keeps
that position across a refresh, the Back button and a shared link.

## ADDED Requirements

### Requirement: Owners grid is paginated
The Owners screen SHALL show one page of owners at a time with a paginator offering page sizes 5, 10
and 20 (default 10), the total number of matching owners, and navigation to the first, previous,
next and last page.

#### Scenario: Default view
- **WHEN** the user opens the Owners screen with 52 owners in the clinic
- **THEN** 10 owners are shown and the paginator reads "1 – 10 of 52"

#### Scenario: Change page size
- **WHEN** the user picks 20 rows per page
- **THEN** 20 owners are shown, starting from the first page

### Requirement: Name and City columns are sortable
The Name and City headers SHALL toggle the sort between ascending and descending; Address, Telephone
and Pets headers SHALL NOT be sortable. The active sort column and direction SHALL be visible.

#### Scenario: Sort by city
- **WHEN** the user clicks the City header
- **THEN** owners are listed by city ascending and the City header shows an ascending indicator

#### Scenario: Reverse the sort
- **WHEN** the user clicks the active City header again
- **THEN** owners are listed by city descending

#### Scenario: Address is not sortable
- **WHEN** the user clicks the Address header
- **THEN** the order does not change

### Requirement: Names read last name first
The Name column SHALL show each owner as "Last, First", the order it sorts by.

#### Scenario: Harry Potter in the grid
- **WHEN** Harry Potter is on the shown page
- **THEN** his Name cell reads "Potter, Harry"

### Requirement: Name header explains its order
The Name header SHALL show a hint, on hover, that the column sorts by last name, then first name.

#### Scenario: Hover the Name header
- **WHEN** the user hovers the Name header
- **THEN** a tooltip reads "Sorted by last name, then first name"

### Requirement: Search runs while typing
The search SHALL run without a button: after the user pauses typing for 300 ms, on Enter, and when
the search box loses focus. Leaving the box with the text unchanged SHALL NOT run a search. Searches
SHALL NOT add a Back step per typed prefix.

#### Scenario: Pause while typing
- **WHEN** the user types `Pot` and stops typing for 300 ms
- **THEN** the owners whose last name starts with `Pot` are listed

#### Scenario: Leave the box unchanged
- **WHEN** the user is on page 3 and tabs out of the search box without changing it
- **THEN** page 3 stays shown

### Requirement: Changing the query returns to the first page
A new last-name search, a change of sort column or direction, or a change of page size SHALL show the
first page of the new result.

#### Scenario: Search from page 3
- **WHEN** the user is on page 3 and searches for last name `Dav`
- **THEN** the first page of the matching owners is shown

#### Scenario: Sort from page 3
- **WHEN** the user is on page 3 and clicks the Name header
- **THEN** the first page in the new order is shown

### Requirement: Position is kept in the URL
Search text, page, page size, sort column and direction SHALL be reflected in the screen's URL query
parameters, and opening such a URL SHALL show that exact view.

#### Scenario: Refresh keeps the position
- **WHEN** the user is on page 2, 20 rows per page, sorted by city descending, and reloads the browser
- **THEN** the same page, size and order are shown

#### Scenario: Back returns to the previous page
- **WHEN** the user moves from page 1 to page 2 and presses Back
- **THEN** page 1 is shown

### Requirement: Landing past the end moves to the last page
When the requested page is past the end of the result, the screen SHALL show the last existing page
instead of an empty grid.

#### Scenario: Shared link to a page that no longer exists
- **WHEN** the user opens a URL for page 6 but the result now has 5 pages
- **THEN** page 5 is shown

### Requirement: Empty result says what was searched
When no owner matches, the screen SHALL say "No owners with last name starting with X", where X is the
searched text, instead of an empty grid.

#### Scenario: No match
- **WHEN** the user searches for last name `Zzzz`
- **THEN** the message "No owners with last name starting with Zzzz" is shown and no grid rows
