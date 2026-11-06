import { screen } from '@testing-library/react'

import { renderThemed } from '@/test/style'

import { Card, CardDescription, CardTitle } from './card'

describe('Card (spec 004, T006)', () => {
  it('is a paper surface named as a region, with a level-2 title and a secondary description', () => {
    renderThemed(
      <Card aria-label="Add user">
        <CardTitle>Add user</CardTitle>
        <CardDescription>Only listed users can sign in.</CardDescription>
      </Card>,
    )
    const region = screen.getByRole('region', { name: 'Add user' })
    expect(region.tagName).toBe('SECTION')
    expect(getComputedStyle(region).backgroundColor).toBe('var(--mui-palette-background-paper)')
    expect(screen.getByRole('heading', { level: 2, name: 'Add user' })).toBeInTheDocument()
    expect(getComputedStyle(screen.getByText('Only listed users can sign in.')).color).toBe('var(--mui-palette-text-secondary)')
  })

  it('takes the theme\'s card radius (spec 015, US1 scenario 5)', () => {
    renderThemed(<Card aria-label="Add user">content</Card>)
    expect(getComputedStyle(screen.getByRole('region', { name: 'Add user' })).borderRadius).toBe('12px')
  })
})
