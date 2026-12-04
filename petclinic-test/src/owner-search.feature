@fixture:default
Feature: Search owners by last name
  As a clinic user
  I want to filter owners by typing part of a last name
  So that I can quickly find the owners I care about

  Background:
    Given the clinic has these owners
      | Potter, Harry   |
      | Potter, Beatrix |

  Scenario Outline: Filter owners by a case-sensitive prefix of the last name
    When I open the owners page
    And I search owners for "<search>"
    Then exactly these owners are listed: "<owners>"

    Examples:
      | search | owners                         |
      | Potter | Potter, Harry; Potter, Beatrix |
      | Pot    | Potter, Harry; Potter, Beatrix |
      | otter  |                                |
      | Harry  |                                |
      | potter |                                |
      | Zzzz   |                                |

  @generate_sequence
  Scenario: Searching with an empty last name lists the first page of owners
    When I open the owners page
    And I search owners for ""
    Then the first page of owners is listed, out of every owner in the clinic

  Scenario: Going back from an owner keeps the page and the sort
    When I open the owners page
    And I sort the owners by "City" descending
    And I go to the next page of owners
    And I open the first owner listed and go back
    Then the same owners are listed, in the same order
    And the grid is still on the same page and sort

  Scenario: Telephone is not sortable
    When I open the owners page
    And I click the "Telephone" column header
    Then the grid is still on the same page and sort
    And the same owners are listed, in the same order
