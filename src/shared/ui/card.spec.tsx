import { render, screen } from '@testing-library/react'

import { Card, CardDescription, CardTitle } from './card'

describe('Card (spec 004, T006)', () => {
  it('is an outlined MUI surface named as a region, with a level-2 title and a description', () => {
    render(
      <Card aria-label="Add user">
        <CardTitle>Add user</CardTitle>
        <CardDescription>Only listed users can sign in.</CardDescription>
      </Card>,
    )
    const region = screen.getByRole('region', { name: 'Add user' })
    expect(region.tagName).toBe('SECTION')
    expect(region).toHaveClass('MuiPaper-outlined')
    expect(screen.getByRole('heading', { level: 2, name: 'Add user' })).toHaveClass('MuiTypography-root')
    expect(screen.getByText('Only listed users can sign in.')).toHaveClass('MuiTypography-body2')
  })
})
