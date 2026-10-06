import { render, screen } from '@testing-library/react'

import { LoadState, PageHeader } from './page'

describe('PageHeader and LoadState (spec 004, T006)', () => {
  it('titles a section with a level-1 heading and its actions', () => {
    render(
      <PageHeader title="Languages">
        <button type="button">Add</button>
      </PageHeader>,
    )
    expect(screen.getByRole('heading', { level: 1, name: 'Languages' })).toHaveClass('MuiTypography-root')
    expect(screen.getByRole('button', { name: 'Add' })).toBeInTheDocument()
  })

  it('announces loading politely and errors as alerts', () => {
    const { rerender } = render(<LoadState />)
    expect(screen.getByRole('status')).toHaveTextContent('Loading…')
    rerender(<LoadState error="Boom" />)
    expect(screen.getByRole('alert')).toHaveTextContent('Boom')
    expect(screen.getByRole('alert')).toHaveClass('MuiTypography-root')
  })
})
