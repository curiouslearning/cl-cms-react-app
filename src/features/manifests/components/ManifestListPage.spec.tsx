import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { createMockApi } from '@/shared/api/mock/createMockApi'
import { defaultSeed } from '@/shared/api/mock/seed'
import { renderRoute } from '@/test/render'

import { ManifestListPage } from './ManifestListPage'

const rowOf = (name: string) => {
  const tr = screen.getByRole('link', { name }).closest('tr')
  if (!tr) throw new Error(`no row ${name}`)
  return within(tr)
}

describe('ManifestListPage (US4)', () => {
  it('lists manifests with type, language, entries, status, enabled and last edit', async () => {
    renderRoute(<ManifestListPage />, { path: '/manifests', role: 'user' })
    await screen.findByRole('table')
    const cells = rowOf('English')
      .getAllByRole('cell')
      .map((c) => c.textContent)
    expect(cells).toEqual(['English', 'language', 'en', '3', 'ok', 'yes', '2026-09-28 10:00 · editor@curiouslearning.org'])
    // Local time (Jest runs in UTC), with the full local time and zone on hover (spec 005, D-2).
    expect(rowOf('English').getByText('2026-09-28 10:00')).toHaveAttribute('title', expect.stringMatching(/September 28, 2026.*UTC/))
    expect(rowOf('hindi-pilot').getByText('1 broken')).toBeInTheDocument()
    expect(rowOf('hindi-pilot').getByText('1 dev')).toBeInTheDocument()
    expect(rowOf('hindi-pilot').getByText('dev-only')).toBeInTheDocument()
    expect(rowOf('hindi-pilot').getByText('no')).toBeInTheDocument()
  })

  it('marks the protected manifest', async () => {
    renderRoute(<ManifestListPage />, { path: '/manifests', role: 'user' })
    await screen.findByRole('table')
    // The title sits on the badge (an MUI chip), around its text label.
    expect(rowOf('all-development').getByText('protected').closest('[title]')).toHaveAttribute('title', 'Protected: cannot be edited or deleted')
  })

  it('opens a manifest from its row', async () => {
    renderRoute(<ManifestListPage />, { path: '/manifests', role: 'user' })
    await userEvent.click(await screen.findByRole('link', { name: 'Kiswahili' }))
    expect(screen.getByRole('status', { name: 'Current location' })).toHaveTextContent('/manifests/mf-sw')
  })

  it('offers "New manifest" to editors only', async () => {
    const { unmount } = renderRoute(<ManifestListPage />, { path: '/manifests', role: 'admin' })
    expect(await screen.findByRole('link', { name: 'New manifest' })).toHaveAttribute('href', '/manifests/new')
    unmount()
    renderRoute(<ManifestListPage />, { path: '/manifests', role: 'contributor' })
    expect(await screen.findByText('Contributors have read-only access to manifests.')).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'New manifest' })).not.toBeInTheDocument()
  })

  it('explains an empty list', async () => {
    const seed = defaultSeed()
    seed.manifests = []
    const mock = createMockApi({ seed, signedInAs: 'user' })
    renderRoute(<ManifestListPage />, { path: '/manifests', ...mock, requireSession: true })
    expect(await screen.findByText('No manifests yet — create one with "New manifest".')).toBeInTheDocument()
  })
})
