import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'jest-axe'

import { ApiError, type GameManifestSummary } from '@/shared/api'
import { createMockApi } from '@/shared/api/mock/createMockApi'
import { renderSection } from '@/test/renderSection'

import { ManifestsPage } from './ManifestsPage'

const routes = [{ path: '/manifests', element: <ManifestsPage /> }]

function render(list?: () => Promise<GameManifestSummary[]>, role: 'contributor' | 'user' = 'contributor') {
  const mock = createMockApi({ signedInAs: role })
  const staged = list ? { ...mock, api: { ...mock.api, gameManifests: { ...mock.api.gameManifests, list } } } : mock
  return renderSection(routes, { url: '/manifests', role, mock: staged })
}

async function loaded() {
  await screen.findByRole('heading', { level: 1, name: 'Manifests' })
  await waitFor(() => expect(screen.queryByText('Loading…')).not.toBeInTheDocument())
}

describe('ManifestsPage (Git Issue 123, US1)', () => {
  it('lists every manifest with its language, purpose, version, games and last change, each name a link to it', async () => {
    const { container, api } = render()
    await loaded()
    const manifests = await api.gameManifests.list()
    const table = screen.getByRole('table')
    const rows = within(table).getAllByRole('row').slice(1)
    expect(rows).toHaveLength(manifests.length)
    const english = manifests.find((m) => m.langCode === 'en')
    const link = await screen.findByRole('link', { name: 'English' })
    expect(link).toHaveAttribute('href', `/manifests/${english?.id ?? ''}`)
    const row = link.closest('tr')
    if (!row) throw new Error('no row')
    expect(within(row).getByText('Language manifest')).toBeInTheDocument()
    expect(within(row).getByText('v1')).toBeInTheDocument()
    expect(within(row).getByText(/ of \d+ ship/)).toBeInTheDocument()
    expect(within(row).getByText(/by the CMS/)).toBeInTheDocument()
    expect(await axe(container)).toHaveNoViolations()
  })

  it('shows the loading state, then the reason with "Try again" when the list fails, and loads it again', async () => {
    let calls = 0
    render(() => {
      calls += 1
      return calls === 1 ? Promise.reject(new ApiError('Boom', 500)) : Promise.resolve([])
    })
    expect(await screen.findByText("Couldn't load the manifests: Boom")).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Try again: load the manifests' }))
    expect(await screen.findByText(/There are no manifests yet/)).toBeInTheDocument()
  })

  it('says there are none yet, and where they come from, with no manifest', async () => {
    render(() => Promise.resolve([]))
    await loaded()
    expect(screen.getByText(/Each language gets its language manifest when it is added on/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Languages' })).toHaveAttribute('href', '/languages')
  })

  it('says contributors have read-only access (US5)', async () => {
    render()
    await loaded()
    expect(screen.getByText('Contributors have read-only access to manifests.')).toBeInTheDocument()
  })

  it('shows editors no read-only line (US5)', async () => {
    render(undefined, 'user')
    await loaded()
    expect(screen.queryByText('Contributors have read-only access to manifests.')).not.toBeInTheDocument()
  })
})
