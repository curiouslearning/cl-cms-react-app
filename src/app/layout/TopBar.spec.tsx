import { screen, within } from '@testing-library/react'
import { axe } from 'jest-axe'

import { renderApp } from '../test/renderApp'

describe('TopBar (spec 015, US2 scenario 5)', () => {
  it('is the page banner with a breadcrumb nav whose last crumb is the current page', async () => {
    renderApp({ url: '/graphemes', signedInAs: 'user' })
    const banner = await screen.findByRole('banner')
    const crumbs = within(within(banner).getByRole('navigation', { name: 'Breadcrumb' }))
    expect(crumbs.getAllByRole('listitem').map((li) => li.textContent)).toEqual(['Language library', 'Letters & sounds'])
    expect(crumbs.getByText('Letters & sounds')).toHaveAttribute('aria-current', 'page')
    expect(crumbs.getByText('Language library')).not.toHaveAttribute('aria-current')
  })

  it('follows the route, nested routes included', async () => {
    renderApp({ url: '/apps/40000000-0000-4000-8000-000000000001/edit', signedInAs: 'user' })
    const crumbs = within(await screen.findByRole('navigation', { name: 'Breadcrumb' }))
    expect(crumbs.getAllByRole('listitem').map((li) => li.textContent)).toEqual(['Games', 'Game library'])
  })

  it('holds the language picker and no search', async () => {
    renderApp({ url: '/inventory', signedInAs: 'user' })
    const banner = within(await screen.findByRole('banner'))
    expect(await banner.findByRole('combobox', { name: 'Language' })).toBeInTheDocument()
    expect(screen.queryByRole('searchbox')).not.toBeInTheDocument()
    expect(screen.queryByRole('search')).not.toBeInTheDocument()
  })

  it('is on the paper colour with a bottom border', async () => {
    renderApp({ url: '/inventory', signedInAs: 'user' })
    const banner = await screen.findByRole('banner')
    expect(getComputedStyle(banner).backgroundColor).toBe('var(--mui-palette-background-paper)')
    expect(getComputedStyle(banner).borderBottomWidth).toBe('1px')
  })

  it('has no accessibility violations', async () => {
    const { container } = renderApp({ url: '/graphemes', signedInAs: 'user' })
    await screen.findByRole('navigation', { name: 'Breadcrumb' })
    expect(await axe(container)).toHaveNoViolations()
  })
})
