import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { Counter } from './Counter'

async function clickTimes(label: string, times: number) {
  const user = userEvent.setup()
  const button = screen.getByRole('button', { name: label })
  for (let i = 0; i < times; i += 1) {
    await user.click(button)
  }
}

describe('Counter', () => {
  it('increments the count', async () => {
    render(<Counter initial={0} max={3} />)
    await clickTimes('Increment', 2)
    expect(screen.getByLabelText('Current count')).toHaveTextContent('2')
  })

  it('cannot exceed its maximum and disables Increment there', async () => {
    render(<Counter initial={0} max={3} />)
    await clickTimes('Increment', 5)
    expect(screen.getByLabelText('Current count')).toHaveTextContent('3')
    expect(screen.getByRole('button', { name: 'Increment' })).toBeDisabled()
  })

  it('cannot go below zero', () => {
    render(<Counter initial={0} max={3} />)
    expect(screen.getByRole('button', { name: 'Decrement' })).toBeDisabled()
  })

  it('resets the count', async () => {
    render(<Counter initial={2} max={3} />)
    await clickTimes('Reset', 1)
    expect(screen.getByLabelText('Current count')).toHaveTextContent('0')
  })
})
