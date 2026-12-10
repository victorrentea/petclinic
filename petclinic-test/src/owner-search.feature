@fixture:default
Feature: Search owners by last name
  As a clinic user
  I want to filter, sort and page through owners
  So that I can quickly find the owners I care about

  Background:
    Given the clinic has these owners
      | Harry Potter   |
      | Beatrix Potter |

  Scenario Outline: Filter owners by a case-sensitive prefix of the last name
    When I open the owners page
    And I search owners for "<search>"
    Then exactly these owners are listed: "<owners>"

    Examples:
      | search | owners                       |
      | Potter | Harry Potter, Beatrix Potter |
      | Pot    | Harry Potter, Beatrix Potter |
      | otter  |                              |
      | Harry  |                              |
      | potter |                              |
      | Zzzz   |                              |

  @generate_sequence
  Scenario: Searching with an empty last name lists every owner
    When I open the owners page
    And I search owners for ""
    Then the paginator counts every owner in the clinic
    And the first 10 owners by name are listed

  Scenario: Sorting by city, Z to A
    When I open the owners page
    And I sort owners by City descending
    Then the listed cities run from Z to A

  Scenario: A reload keeps the page, its size and its order
    When I open the owners page
    And I show 5 owners per page
    And I sort owners by City descending
    And I go to the next page of owners
    Then 5 owners are listed
    When I reload the browser
    Then the same owners are listed as before the reload
