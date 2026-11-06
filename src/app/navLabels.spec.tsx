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
  ['Letters & sounds', '/graphemes'],
  ['Letters & sounds', `/graphemes/${seedIds.grapheme('c')}`],
  ['Words', '/words'],
  ['Words', `/words/${seedIds.word('cat')}`],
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
  ['Manifests', '/manifests'],
  ['Manifests', '/manifests/mf-hindi-pilot'],
  ['Manifests', '/manifests/new'],
  ['Publish', '/publish'],
  ['MCP & developer tools', '/tokens'],
  ['Users', '/users'],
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
