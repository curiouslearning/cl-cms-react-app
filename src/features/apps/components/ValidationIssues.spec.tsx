import { render, screen, within } from '@testing-library/react'
import { axe } from 'jest-axe'

import { ValidationIssues } from './ValidationIssues'

describe('ValidationIssues (spec 008, US4 scenario 11)', () => {
  it('announces the message and lists each problem as path: message', async () => {
    const { container } = render(
      <ValidationIssues
        message="Content does not match the app schema 2.0.0 (2 problems)"
        issues={[
          { path: '', message: "must have required property 'title'" },
          { path: '/Levels/0/LevelMeta', message: 'must be object' },
        ]}
      />,
    )
    const alert = screen.getByRole('alert')
    expect(alert).toHaveTextContent("Content does not match the app schema 2.0.0 (2 problems)")
    expect(within(alert).getAllByRole('listitem').map((li) => li.textContent)).toEqual([
      "(document): must have required property 'title'",
      '/Levels/0/LevelMeta: must be object',
    ])
    expect(await axe(container)).toHaveNoViolations()
  })

  it('shows only the message without problems', () => {
    render(<ValidationIssues message="Bad request" issues={[]} />)
    expect(screen.queryByRole('list')).not.toBeInTheDocument()
  })
})
