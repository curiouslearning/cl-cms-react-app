import { screen, waitFor, within } from '@testing-library/react'

import { seedIds } from '@/shared/api/mock/seed'

import { renderApp } from './test/renderApp'

/**
 * One label per section (spec 015, FR-027, research R9): the sidebar link, the breadcrumb's last crumb and the page's
 * `h1` are the same words on every page of the section, so a person who follows a link lands on a page that says what
 * the link said.
 */
const APP = '40000000-0000-4000-8000-000000000001'

const PAGES: readonly (readonly [label: string, url: string])[] = [
  ['Languages', '/languages'],
  ['UI text', '/ui-text'],
  ['Review assignments', '/review-assignments'],
  ['Review assignments', `/review-assignments/${seedIds.reviewAssignment}`],
  ['Activity library', '/activity-library'],
  ['Game library', '/apps'],
  ['Game library', `/apps/${APP}`],
  ['Game library', `/apps/${APP}/contents/50000000-0000-4000-8000-000000000001`],
  ['Game library', `/apps/${APP}/schema/versions`],
  ['Game library', `/apps/${APP}/schema/versions/1`],
  ['Game library', `/apps/${APP}/schema`],
  ['Game library', '/apps/new'],
  ['Game library', `/apps/${APP}/edit`],
  ['Game library', `/apps/${APP}/contents/new`],
  ['Content versions', '/inventory'],
  ['Upload content', '/upload'],
  ['Groups', '/groups'],
  ['Groups', '/groups/91000000-0000-4000-8000-000000000001'],
  ['Publish', '/publish'],
  ['MCP & developer tools', '/tokens'],
  ['Users', '/users'],
  ['Audit log', '/audit-log'],
]

/**
 * The one named exception (spec 016, FR-044, D9): the library's sidebar item and last crumb are "Library" (it sits in the
 * "Language library" group, whose label the crumb trail already shows), and its page heading is "Language library".
 */
const LIBRARY_PAGES: readonly (readonly [url: string])[] = [
  ['/library'],
  ['/library?tab=words'],
  [`/library?tab=letters&asset=${seedIds.grapheme('c')}`],
]

describe('sidebar link, breadcrumb and page heading say the same (FR-027)', () => {
  it.each(PAGES)('%s at %s', async (label, url) => {
    renderApp({ url, signedInAs: 'admin' })
    const heading = await screen.findByRole('heading', { level: 1 })
    expect(heading).toHaveTextContent(label)
    expect(heading.textContent).toBe(label)
    const link = within(screen.getByRole('navigation', { name: 'Sections' }))
      .getAllByRole('link')
      .find((a) => a.getAttribute('aria-current') === 'page')
    expect(link?.textContent).toBe(label)
    const crumbs = within(screen.getByRole('navigation', { name: 'Breadcrumb' })).getAllByRole('listitem')
    expect(crumbs[crumbs.length - 1]?.textContent).toBe(label)
    await waitFor(() => expect(screen.queryByText(/^Loading/)).not.toBeInTheDocument())
  })
})

describe('the library is the one section whose heading differs from its link (spec 016, FR-044)', () => {
  it.each(LIBRARY_PAGES)('%s: link and last crumb "Library", heading "Language library"', async (url) => {
    renderApp({ url, signedInAs: 'admin' })
    const heading = await screen.findByRole('heading', { level: 1 })
    expect(heading.textContent).toBe('Language library')
    const link = within(screen.getByRole('navigation', { name: 'Sections' }))
      .getAllByRole('link')
      .find((a) => a.getAttribute('aria-current') === 'page')
    expect(link?.textContent).toBe('Library')
    const crumbs = within(screen.getByRole('navigation', { name: 'Breadcrumb' })).getAllByRole('listitem')
    expect(crumbs.map((c) => c.textContent)).toEqual(['Language library', 'Library'])
    await waitFor(() => expect(screen.queryByText(/^Loading/)).not.toBeInTheDocument())
  })

  it('is the only route whose heading differs from its link: every other page keeps the three words equal', () => {
    expect(PAGES.every(([label]) => label !== 'Library' && label !== 'Language library')).toBe(true)
  })
})
