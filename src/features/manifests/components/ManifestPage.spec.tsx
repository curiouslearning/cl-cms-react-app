import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'jest-axe'

import { ApiError, type GameManifest, type Role } from '@/shared/api'
import { createMockApi } from '@/shared/api/mock/createMockApi'
import { gameManifestJson } from '@/test/contractFixtures'
import { renderSection } from '@/test/renderSection'

import { ManifestPage } from './ManifestPage'

const routes = [{ path: '/manifests/:id', element: <ManifestPage /> }]

/**
 * The contract fixture as the client decodes it (`http/gameManifests.spec.ts`): parts for packs, the icon as a flag.
 * Justified cast: the fixture is checked against the contract's `GameManifest`; only its literals are widened.
 */
const FIXTURE = {
  ...gameManifestJson,
  entries: gameManifestJson.entries.map(({ packs, icon, engineSettings: _settings, ...rest }) => ({ ...rest, parts: packs, hasIcon: icon !== null })),
} as unknown as GameManifest

type Mock = ReturnType<typeof createMockApi>

/** Renders a manifest page against the mock, or with `get` staged. */
function render({ role = 'contributor', get, mock = createMockApi({ signedInAs: role }) }: { readonly role?: Role; readonly get?: Mock['api']['gameManifests']['get']; readonly mock?: Mock } = {}) {
  const staged = get ? { ...mock, api: { ...mock.api, gameManifests: { ...mock.api.gameManifests, get } } } : mock
  return renderSection(routes, { url: `/manifests/${FIXTURE.id}`, role, mock: staged })
}

async function loaded(name = 'Swahili') {
  await screen.findByRole('heading', { level: 1, name })
  await waitFor(() => expect(screen.queryByText('Loading…')).not.toBeInTheDocument())
}

const rowOf = (title: string) => {
  const row = screen.getByRole('rowheader', { name: new RegExp(title) }).closest('tr')
  if (!row) throw new Error(`no row for ${title}`)
  return row
}

describe('ManifestPage: one manifest (Git Issue 123, US2)', () => {
  it('shows the header: name, language, purpose, version and the last change, and that the next Publish ships it', async () => {
    const { container } = render({ get: () => Promise.resolve(FIXTURE) })
    await loaded()
    expect(screen.getByText(/Swahili \(sw\) · Language manifest · Version 3, changed/)).toBeInTheDocument()
    expect(screen.getByText(/by editor@curiouslearning.org/)).toBeInTheDocument()
    expect(screen.getByText(/language manifest: the next Publish ships its games that ship/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Go to Publish' })).toHaveAttribute('href', '/publish')
    expect(screen.getByRole('link', { name: 'All manifests' })).toHaveAttribute('href', '/manifests')
    expect(await axe(container)).toHaveNoViolations()
  })

  it('says a study manifest is not published', async () => {
    render({ get: () => Promise.resolve({ ...FIXTURE, purpose: 'study', name: 'Swahili study' }) })
    await loaded('Swahili study')
    expect(screen.getByText(/This manifest is not published/)).toBeInTheDocument()
  })

  it("shows each game's position, title and key, pins, newer version, shipping state and check", async () => {
    render({ get: () => Promise.resolve(FIXTURE) })
    await loaded()
    const wg = within(rowOf('Word Garden'))
    expect(wg.getAllByRole('cell')[0]).toHaveTextContent('1')
    expect(wg.getByText('wg')).toBeInTheDocument()
    expect(wg.getByRole('list', { name: 'Pinned versions of Word Garden' })).toHaveTextContent('Engine:v1Newer version available: v2Language pack:v1')
    expect(wg.getByText('Ships')).toBeInTheDocument()
    expect(wg.getByText('Complete')).toBeInTheDocument()
    const fox = within(rowOf('Mbweha'))
    expect(fox.getByRole('list', { name: 'Pinned versions of Mbweha' })).toHaveTextContent('Engine:v4Book:Nothing pinnedLanguage pack:v1 not ready')
    expect(fox.getByText('Off')).toBeInTheDocument()
    expect(fox.getByText('Short')).toBeInTheDocument()
  })

  it('says why a game does not ship, a gone pin included', async () => {
    const [, fox] = FIXTURE.entries
    if (!fox) throw new Error('two games')
    const broken = { ...fox, enabled: true, problems: [{ code: 'pinned-version-missing', kind: 'core', itemId: 'x' }, { code: 'other', unknownCode: 'future' }] } as const
    render({ get: () => Promise.resolve({ ...FIXTURE, entries: [broken] }) })
    await loaded()
    const row = within(rowOf('Mbweha'))
    expect(row.getByText('Has problems')).toBeInTheDocument()
    expect(row.getByRole('list', { name: 'Problems of Mbweha' })).toHaveTextContent(
      "Its pinned book version no longer exists: pin another versionCan't be shipped (future)",
    )
  })

  it('counts the games whose check is short or could not run, with a link to the language assets', async () => {
    render({ get: () => Promise.resolve(FIXTURE) })
    await loaded()
    expect(screen.getByText(/1 game needs library assets this language doesn't have, or couldn't be checked\./)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'See the language assets' })).toHaveAttribute('href', '/inventory/requirements/language-assets?language=sw')
  })

  it('says a manifest with no games has none', async () => {
    render({ get: () => Promise.resolve({ ...FIXTURE, entries: [] }) })
    await loaded()
    expect(screen.getByText('This manifest has no games yet.')).toBeInTheDocument()
    expect(screen.queryByText(/See the language assets/)).not.toBeInTheDocument()
  })

  it("says an unknown manifest doesn't exist, with a link to all of them", async () => {
    render({ get: () => Promise.reject(new ApiError('Not found', 404)) })
    expect(await screen.findByText(/This manifest doesn't exist\./)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Try again/ })).not.toBeInTheDocument()
  })

  it('shows the reason with "Try again" when the manifest fails to load, and loads it again', async () => {
    let calls = 0
    render({
      get: () => {
        calls += 1
        return calls === 1 ? Promise.reject(new ApiError('Boom', 500)) : Promise.resolve(FIXTURE)
      },
    })
    expect(await screen.findByText("Couldn't load the manifest: Boom")).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Try again: load the manifest' }))
    await loaded()
  })

  it("opens the mock's English language manifest with its games", async () => {
    const mock = createMockApi({ signedInAs: 'contributor' })
    const english = (await mock.api.gameManifests.list()).find((m) => m.langCode === 'en')
    renderSection(routes, { url: `/manifests/${english?.id ?? ''}`, role: 'contributor', mock })
    await loaded('English')
    expect(screen.getByRole('rowheader', { name: /Feed The Monster/ })).toBeInTheDocument()
  })
})
