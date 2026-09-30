Feature: Counter
  As a learner
  I want to increase and decrease a counter
  So that I can keep track of a bounded number

  Scenario: Incrementing the counter
    Given the counter starts at 0 with a maximum of 3
    When I click "Increment" 2 times
    Then the count should be 2

  Scenario: The counter cannot exceed its maximum
    Given the counter starts at 0 with a maximum of 3
    When I click "Increment" 5 times
    Then the count should be 3
    And the "Increment" button should be disabled

  Scenario: The counter cannot go below zero
    Given the counter starts at 0 with a maximum of 3
    Then the "Decrement" button should be disabled

  Scenario: Resetting the counter
    Given the counter starts at 2 with a maximum of 3
    When I click "Reset" 1 times
    Then the count should be 0
