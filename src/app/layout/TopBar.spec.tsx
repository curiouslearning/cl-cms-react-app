import { screen, within } from '@testing-library/react'
import { axe } from 'jest-axe'

import { renderApp } from '../test/renderApp'

describe('TopBar (spec 015, US2 scenario 5)', () => {
  it('is the page banner with a breadcrumb nav whose last crumb is the current page', async () => {
    renderApp({ url: '/library', signedInAs: 'user' })
    const banner = await screen.findByRole('banner')
    const crumbs = within(within(banner).getByRole('navigation', { name: 'Breadcrumb' }))
    expect(crumbs.getAllByRole('listitem').map((li) => li.textContent)).toEqual(['Language library', 'Library'])
    expect(crumbs.getByText('Library')).toHaveAttribute('aria-current', 'page')
    expect(crumbs.getByText('Language library')).not.toHaveAttribute('aria-current')
    // The canvas: the current crumb in bold, the others in the regular weight.
    expect(getComputedStyle(crumbs.getByText('Library')).fontWeight).toBe('700')
    expect(getComputedStyle(crumbs.getByText('Language library')).fontWeight).toBe('400')
  })

  it('follows the route, nested routes included', async () => {
    renderApp({ url: '/apps/40000000-0000-4000-8000-000000000001/edit', signedInAs: 'user' })
    const crumbs = within(await screen.findByRole('navigation', { name: 'Breadcrumb' }))
    expect(crumbs.getAllByRole('listitem').map((li) => li.textContent)).toEqual(['Games', 'Game library'])
  })

  it('holds the language picker, the Appearance select and no search', async () => {
    renderApp({ url: '/inventory', signedInAs: 'user' })
    const banner = within(await screen.findByRole('banner'))
    expect(await banner.findByRole('combobox', { name: 'Language' })).toBeInTheDocument()
    expect(banner.getByRole('combobox', { name: 'Appearance' })).toBeInTheDocument()
    expect(screen.queryByRole('searchbox')).not.toBeInTheDocument()
    expect(screen.queryByRole('search')).not.toBeInTheDocument()
  })

  it.each([
    ['library page, which has its own (T027)', '/library'],
    ['UI text page, which has its own (Git Issue #43)', '/ui-text'],
  ])('leaves the language picker to the %s', async (_page, url) => {
    renderApp({ url, signedInAs: 'user' })
    const banner = within(await screen.findByRole('banner'))
    expect(banner.queryByRole('combobox', { name: 'Language' })).not.toBeInTheDocument()
    expect(await screen.findAllByRole('combobox', { name: 'Language' })).toHaveLength(1)
  })

  it('is on the paper colour with a bottom border', async () => {
    renderApp({ url: '/inventory', signedInAs: 'user' })
    const banner = await screen.findByRole('banner')
    expect(getComputedStyle(banner).backgroundColor).toBe('var(--mui-palette-background-paper)')
    expect(getComputedStyle(banner).borderBottomWidth).toBe('1px')
  })

  it('has no accessibility violations', async () => {
    const { container } = renderApp({ url: '/library', signedInAs: 'user' })
    await screen.findByRole('navigation', { name: 'Breadcrumb' })
    expect(await axe(container)).toHaveNoViolations()
  })
})
