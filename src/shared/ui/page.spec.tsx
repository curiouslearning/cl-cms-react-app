import { render, screen } from '@testing-library/react'

import { renderThemed } from '@/test/style'

import { LoadState, PageHeader } from './page'

describe('PageHeader and LoadState (spec 004, T006)', () => {
  it('titles a section with a level-1 heading and its actions', () => {
    render(
      <PageHeader title="Languages">
        <button type="button">Add</button>
      </PageHeader>,
    )
    expect(screen.getByRole('heading', { level: 1, name: 'Languages' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Add' })).toBeInTheDocument()
  })

  it('announces loading politely and errors as alerts', () => {
    const { unmount } = renderThemed(<LoadState />)
    expect(screen.getByRole('status')).toHaveTextContent('Loading…')
    unmount()
    renderThemed(<LoadState error="Boom" />)
    expect(screen.getByRole('alert')).toHaveTextContent('Boom')
    expect(getComputedStyle(screen.getByRole('alert')).color).toBe('var(--mui-palette-error-main)')
  })
})
