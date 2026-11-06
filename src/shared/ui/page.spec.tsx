import { render, screen } from '@testing-library/react'
import { axe } from 'jest-axe'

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

  it('shows the eyebrow above the title, the description below it and the actions through `actions`', () => {
    renderThemed(
      <PageHeader title="Words" eyebrow="Swahili" description="Every word in this language." actions={<button type="button">Add word</button>} />,
    )
    const heading = screen.getByRole('heading', { level: 1, name: 'Words' })
    const eyebrow = screen.getByText('Swahili')
    const description = screen.getByText('Every word in this language.')
    expect(eyebrow.compareDocumentPosition(heading) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(heading.compareDocumentPosition(description) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(getComputedStyle(description).color).toBe('var(--mui-palette-text-secondary)')
    expect(screen.getByRole('button', { name: 'Add word' })).toBeInTheDocument()
  })

  it('prefers `actions` over the legacy children', () => {
    renderThemed(
      <PageHeader title="Words" actions={<button type="button">New</button>}>
        <button type="button">Old</button>
      </PageHeader>,
    )
    expect(screen.getByRole('button', { name: 'New' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Old' })).toBeNull()
  })

  it('wraps the actions under the title when there is no room', () => {
    renderThemed(<PageHeader title="Words" actions={<button type="button">Add</button>} />)
    const row = screen.getByRole('heading', { level: 1 }).parentElement?.parentElement as HTMLElement
    expect(getComputedStyle(row).flexWrap).toBe('wrap')
  })

  it('has no accessibility violations', async () => {
    const { container } = renderThemed(<PageHeader title="Words" eyebrow="Swahili" description="d" actions={<button type="button">Add</button>} />)
    expect(await axe(container)).toHaveNoViolations()
  })
})
