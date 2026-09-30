import { render, screen } from '@testing-library/react'
import userEvent, { type UserEvent } from '@testing-library/user-event'
import { defineFeature, loadFeature, type DefineStepFunction } from 'jest-cucumber'

import { Counter } from '../components/Counter'

const feature = loadFeature('./counter.feature', { loadRelativePath: true })

defineFeature(feature, (test) => {
  let user: UserEvent

  beforeEach(() => {
    user = userEvent.setup()
  })

  const givenCounter = (given: DefineStepFunction) => {
    given(/^the counter starts at (\d+) with a maximum of (\d+)$/, (initial: string, max: string) => {
      render(<Counter initial={Number(initial)} max={Number(max)} />)
    })
  }

  const whenClick = (when: DefineStepFunction) => {
    when(/^I click "(.+)" (\d+) times$/, async (label: string, times: string) => {
      const button = screen.getByRole('button', { name: label })
      for (let i = 0; i < Number(times); i += 1) {
        await user.click(button)
      }
    })
  }

  const thenCount = (then: DefineStepFunction) => {
    then(/^the count should be (\d+)$/, (expected: string) => {
      expect(screen.getByLabelText('Current count')).toHaveTextContent(expected)
    })
  }

  const thenDisabled = (then: DefineStepFunction) => {
    then(/^the "(.+)" button should be disabled$/, (label: string) => {
      expect(screen.getByRole('button', { name: label })).toBeDisabled()
    })
  }

  test('Incrementing the counter', ({ given, when, then }) => {
    givenCounter(given)
    whenClick(when)
    thenCount(then)
  })

  test('The counter cannot exceed its maximum', ({ given, when, then, and }) => {
    givenCounter(given)
    whenClick(when)
    thenCount(then)
    thenDisabled(and)
  })

  test('The counter cannot go below zero', ({ given, then }) => {
    givenCounter(given)
    thenDisabled(then)
  })

  test('Resetting the counter', ({ given, when, then }) => {
    givenCounter(given)
    whenClick(when)
    thenCount(then)
  })
})
