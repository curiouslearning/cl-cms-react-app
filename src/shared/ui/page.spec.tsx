import { render, screen } from '@testing-library/react'

import { renderThemed } from '@/test/style'

import { LoadState, PageHeader, PageLoadState } from './page'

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

  it('shows a whole page that is still loading as the loading state centred in a page frame (T052)', () => {
    renderThemed(<PageLoadState />)
    const status = screen.getByRole('status')
    expect(status).toHaveTextContent('Loading…')
    const frame = status.parentElement
    if (!frame) throw new Error('no frame')
    const style = getComputedStyle(frame)
    expect(style.display).toBe('flex')
    expect(style.alignItems).toBe('center')
    expect(style.justifyContent).toBe('center')
    expect(style.minHeight).toBe('100svh')
  })
})
