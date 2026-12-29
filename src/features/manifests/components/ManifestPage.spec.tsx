import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'jest-axe'

import { ApiError, type GameManifest, type LanguageAssets, type Role } from '@/shared/api'
import { createMockApi } from '@/shared/api/mock/createMockApi'
import { gameManifestJson } from '@/test/contractFixtures'
import { renderSection } from '@/test/renderSection'

import { ManifestsPage } from './ManifestsPage'

/** As `src/app/routes.tsx` has them (Git Issue 116): a manifest is the selected one of the two-panel page. */
const routes = [{ path: '/manifests', element: <ManifestsPage />, children: [{ index: true, element: null }, { path: ':id', element: null }] }]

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
  await screen.findByRole('heading', { level: 2, name })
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
    const panel = within(screen.getByRole('region', { name: 'Swahili' }))
    expect(panel.getByText('Language manifest')).toBeInTheDocument()
    expect(panel.getByText(/Swahili \(sw\) · Version 3 · changed/)).toBeInTheDocument()
    expect(screen.getByText(/by editor@curiouslearning.org/)).toBeInTheDocument()
    expect(screen.getByText(/language manifest: the next Publish ships its games that ship/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Go to Publish' })).toHaveAttribute('href', '/publish')
    expect(screen.getByRole('link', { name: 'All manifests' })).toHaveAttribute('href', '/manifests')
    expect(await axe(container)).toHaveNoViolations()
  })

  it('shows the state chip beside the purpose chip (Git Issue 122)', async () => {
    render({ get: () => Promise.resolve({ ...FIXTURE, state: 'qa' }) })
    await loaded()
    const panel = within(screen.getByRole('region', { name: 'Swahili' }))
    expect(panel.getByRole('heading', { level: 2, name: 'Swahili' }).parentElement).toHaveTextContent(/^SwahiliLanguage manifestQA$/)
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

  it('puts the games table in its own scroll region, named "Games table", that the keyboard can reach', async () => {
    render({ get: () => Promise.resolve(FIXTURE) })
    await loaded()
    const region = screen.getByRole('region', { name: 'Games table' })
    expect(region).toHaveAttribute('tabindex', '0')
    expect(within(region).getByRole('rowheader', { name: /Word Garden/ })).toBeInTheDocument()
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

  it('says a pinned version that no longer exists is gone, not that nothing is pinned, in the text and in the select', async () => {
    const [, fox] = FIXTURE.entries
    if (!fox) throw new Error('two games')
    const broken = { ...fox, enabled: true, problems: [{ code: 'pinned-version-missing', kind: 'core', itemId: 'x' }] } as const
    const view = render({ get: () => Promise.resolve({ ...FIXTURE, entries: [broken] }) })
    await loaded()
    expect(within(rowOf('Mbweha')).getByRole('list', { name: 'Pinned versions of Mbweha' })).toHaveTextContent('Engine:v4Book:Pinned version is goneLanguage pack:v1 not ready')
    view.unmount()
    render({ role: 'user', get: () => Promise.resolve({ ...FIXTURE, entries: [broken] }) })
    const select = await screen.findByRole('combobox', { name: 'Book version of Mbweha' })
    expect(within(select).getByRole('option', { name: 'Pinned version is gone' })).toBeInTheDocument()
    expect(within(select).queryByRole('option', { name: 'Nothing pinned' })).not.toBeInTheDocument()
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

/** The mock with its English language manifest made; renders that manifest's page for `role`. */
async function renderEnglish(role: Role, change: (mock: Mock) => Mock = (m) => m, prepare?: (mock: Mock, id: string) => Promise<unknown>) {
  const base = createMockApi({ signedInAs: role })
  const english = (await base.api.gameManifests.list()).find((m) => m.langCode === 'en')
  if (prepare && english) await prepare(base, english.id)
  const mock = change(base)
  const view = renderSection(routes, { url: `/manifests/${english?.id ?? ''}`, role, mock })
  await loaded('English')
  return view
}

const engineSelect = () => screen.findByRole('combobox', { name: 'Engine version of Feed The Monster' })

describe('ManifestPage: moving a pin (Git Issue 123, US3)', () => {
  it("offers the part's versions, newest first, asks first, then moves the pin and shows the new version", async () => {
    await renderEnglish('user')
    const select = await engineSelect()
    expect(select).toHaveValue('item-002')
    expect(within(select).getAllByRole('option').map((o) => o.textContent)).toEqual(['v2 (newest)', 'v1'])
    await userEvent.selectOptions(select, 'item-001')
    const dialog = await screen.findByRole('alertdialog', { name: 'Move the pin of Feed The Monster?' })
    expect(dialog).toHaveTextContent('Engine goes from v2 to v1. The next Publish ships v1 in English.')
    expect(await axe(document.body)).toHaveNoViolations()
    await userEvent.click(within(dialog).getByRole('button', { name: 'Move pin' }))
    expect(await screen.findByText('Pin moved to v1')).toBeInTheDocument()
    await waitFor(() => expect(select).toHaveValue('item-001'))
    expect(screen.getByText(/Version 2 · changed/)).toBeInTheDocument()
    expect(within(rowOf('Feed The Monster')).getByText('Newer version available: v2')).toBeInTheDocument()
  })

  it('changes nothing when the person cancels', async () => {
    const { controls } = await renderEnglish('user')
    const select = await engineSelect()
    await userEvent.selectOptions(select, 'item-001')
    await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())
    expect(select).toHaveValue('item-002')
    expect(controls.db.gameManifests.find((m) => m.langCode === 'en')?.version).toBe(1)
  })

  it("says in plain words that a version's files are not stored yet (PACK_NOT_READY), and the pin stays", async () => {
    await renderEnglish('user', (m) => ({
      ...m,
      api: { ...m.api, gameManifests: { ...m.api.gameManifests, pin: () => Promise.reject(new ApiError('That version is not stored yet.', 422, { code: 'PACK_NOT_READY' })) } },
    }))
    const select = await engineSelect()
    await userEvent.selectOptions(select, 'item-001')
    await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Move pin' }))
    expect(await screen.findByText("Couldn't move the pin: that version's files are not stored yet. Nothing was changed.")).toBeInTheDocument()
    expect(select).toHaveValue('item-002')
  })

  it("shows the API's reason for any other refusal, and the pin stays", async () => {
    await renderEnglish('user', (m) => ({
      ...m,
      api: { ...m.api, gameManifests: { ...m.api.gameManifests, pin: () => Promise.reject(new ApiError('That slot takes another kind.', 422, { code: 'PIN_WRONG_SLOT' })) } },
    }))
    const select = await engineSelect()
    await userEvent.selectOptions(select, 'item-001')
    await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Move pin' }))
    expect(await screen.findByText("Couldn't move the pin: That slot takes another kind.")).toBeInTheDocument()
    expect(select).toHaveValue('item-002')
  })

  it('says someone else changed the manifest and loads it again on MANIFEST_CHANGED', async () => {
    let reads = 0
    await renderEnglish('user', (m) => ({
      ...m,
      api: {
        ...m.api,
        gameManifests: {
          ...m.api.gameManifests,
          get: (id) => {
            reads += 1
            return m.api.gameManifests.get(id)
          },
          pin: () => Promise.reject(new ApiError('The manifest changed.', 409, { code: 'MANIFEST_CHANGED', details: { version: 2 } })),
        },
      },
    }))
    await userEvent.selectOptions(await engineSelect(), 'item-001')
    await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Move pin' }))
    expect(await screen.findByText('Someone else changed this manifest. It was loaded again, so check it and try again.')).toBeInTheDocument()
    await waitFor(() => expect(reads).toBe(2))
  })

  it('reads the versions to pin again too on MANIFEST_CHANGED', async () => {
    let inventoryReads = 0
    await renderEnglish('user', (m) => ({
      ...m,
      api: {
        ...m.api,
        content: {
          ...m.api.content,
          inventory: () => {
            inventoryReads += 1
            return m.api.content.inventory()
          },
        },
        gameManifests: {
          ...m.api.gameManifests,
          pin: () => Promise.reject(new ApiError('The manifest changed.', 409, { code: 'MANIFEST_CHANGED', details: { version: 2 } })),
        },
      },
    }))
    await userEvent.selectOptions(await engineSelect(), 'item-001')
    await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Move pin' }))
    expect(await screen.findByText('Someone else changed this manifest. It was loaded again, so check it and try again.')).toBeInTheDocument()
    await waitFor(() => expect(inventoryReads).toBe(2))
  })

  it('does not start another change while the manifest is read again after MANIFEST_CHANGED', async () => {
    let reads = 0
    let pins = 0
    let finishRead: () => void = () => undefined
    await renderEnglish('user', (m) => ({
      ...m,
      api: {
        ...m.api,
        gameManifests: {
          ...m.api.gameManifests,
          get: (id) => {
            reads += 1
            if (reads === 1) return m.api.gameManifests.get(id)
            return new Promise((resolve) => {
              finishRead = () => resolve(m.api.gameManifests.get(id))
            })
          },
          pin: () => {
            pins += 1
            return Promise.reject(new ApiError('The manifest changed.', 409, { code: 'MANIFEST_CHANGED', details: { version: 2 } }))
          },
        },
      },
    }))
    const select = await engineSelect()
    await userEvent.selectOptions(select, 'item-001')
    await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Move pin' }))
    expect(await screen.findByText('Someone else changed this manifest. It was loaded again, so check it and try again.')).toBeInTheDocument()
    await waitFor(() => expect(reads).toBe(2))
    expect(select).toHaveAttribute('aria-disabled', 'true')
    await userEvent.selectOptions(select, 'item-001')
    await new Promise((resolve) => setTimeout(resolve, 50))
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    expect(pins).toBe(1)
    finishRead()
    await waitFor(() => expect(select).not.toHaveAttribute('aria-disabled'))
  })

  it('sends no second request while a change is running', async () => {
    let pins = 0
    let removes = 0
    let finishPin: () => void = () => undefined
    await renderEnglish('user', (m) => ({
      ...m,
      api: {
        ...m.api,
        gameManifests: {
          ...m.api.gameManifests,
          pin: (id, appKey, kind, itemId, expectedVersion) => {
            pins += 1
            return new Promise((resolve, reject) => {
              finishPin = () => m.api.gameManifests.pin(id, appKey, kind, itemId, expectedVersion).then(resolve, reject)
            })
          },
          removeEntry: (id, appKey, expectedVersion) => {
            removes += 1
            return m.api.gameManifests.removeEntry(id, appKey, expectedVersion)
          },
        },
      },
    }))
    const select = await engineSelect()
    await userEvent.selectOptions(select, 'item-001')
    await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Move pin' }))
    await waitFor(() => expect(pins).toBe(1))
    await userEvent.click(within(rowOf('Sight Words')).getByRole('button', { name: 'Remove Sight Words' }))
    await userEvent.selectOptions(select, 'item-001')
    await new Promise((resolve) => setTimeout(resolve, 50))
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    expect(pins).toBe(1)
    expect(removes).toBe(0)
    finishPin()
    expect(await screen.findByText('Pin moved to v1')).toBeInTheDocument()
  })

  it('keeps the games on screen while the manifest is read again after MANIFEST_CHANGED', async () => {
    let reads = 0
    let finishRead: () => void = () => undefined
    await renderEnglish('user', (m) => ({
      ...m,
      api: {
        ...m.api,
        gameManifests: {
          ...m.api.gameManifests,
          get: (id) => {
            reads += 1
            if (reads === 1) return m.api.gameManifests.get(id)
            return new Promise((resolve) => {
              finishRead = () => resolve(m.api.gameManifests.get(id))
            })
          },
          pin: () => Promise.reject(new ApiError('The manifest changed.', 409, { code: 'MANIFEST_CHANGED', details: { version: 2 } })),
        },
      },
    }))
    await userEvent.selectOptions(await engineSelect(), 'item-001')
    await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Move pin' }))
    await waitFor(() => expect(reads).toBe(2))
    expect(screen.getByRole('table')).toBeInTheDocument()
    expect(screen.getByRole('rowheader', { name: /Feed The Monster/ })).toBeInTheDocument()
    expect(screen.queryByText('Loading…')).not.toBeInTheDocument()
    finishRead()
    await waitFor(() => expect(screen.getByRole('combobox', { name: 'Engine version of Feed The Monster' })).not.toHaveAttribute('aria-disabled'))
    expect(screen.getByRole('table')).toBeInTheDocument()
  })

  it('shows the pins as text and a "Try again" when the versions fail to load', async () => {
    let calls = 0
    await renderEnglish('user', (m) => ({
      ...m,
      api: {
        ...m.api,
        content: {
          ...m.api.content,
          inventory: () => {
            calls += 1
            return calls === 1 ? Promise.reject(new ApiError('Boom', 500)) : m.api.content.inventory()
          },
        },
      },
    }))
    expect(await screen.findByText("Couldn't load the versions to pin: Boom")).toBeInTheDocument()
    expect(screen.queryByRole('combobox', { name: 'Engine version of Feed The Monster' })).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Try again: load the versions to pin' }))
    expect(await engineSelect()).toHaveValue('item-002')
  })
})

describe('ManifestPage: adding a game (Git Issue 123, US4)', () => {
  it('adds a game the language has but the manifest does not list, at the end, with its pins', async () => {
    await renderEnglish('user', undefined, (m, id) => m.api.gameManifests.removeEntry(id, 'sight-words', 1))
    expect(screen.queryByRole('rowheader', { name: /Sight Words/ })).not.toBeInTheDocument()
    const picker = screen.getByRole('combobox', { name: 'Game to add' })
    expect(within(picker).getAllByRole('option').map((o) => o.textContent)).toEqual(['Sight Words (sight-words)'])
    await userEvent.click(screen.getByRole('button', { name: 'Add game' }))
    expect(await screen.findByText('Game added')).toBeInTheDocument()
    const rows = within(screen.getByRole('table')).getAllByRole('row')
    expect(rows.at(-1)).toHaveTextContent('Sight Words')
    expect(screen.getByText('Every game with a language pack in English is already in this manifest.')).toBeInTheDocument()
  })

  it('says when there is no game to add', async () => {
    await renderEnglish('user')
    expect(screen.getByText('Every game with a language pack in English is already in this manifest.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Add game' })).not.toBeInTheDocument()
  })
})

describe('ManifestPage: removing a game (Git Issue 123, US5)', () => {
  it('asks first, then removes the game, which can be added again', async () => {
    await renderEnglish('user')
    await userEvent.click(within(rowOf('Sight Words')).getByRole('button', { name: 'Remove Sight Words' }))
    const dialog = await screen.findByRole('alertdialog', { name: 'Remove Sight Words from English?' })
    expect(dialog).toHaveTextContent("Its pins are dropped. The game stays on Apps and can be added again.")
    expect(await axe(document.body)).toHaveNoViolations()
    await userEvent.click(within(dialog).getByRole('button', { name: 'Remove' }))
    expect(await screen.findByText('Game removed')).toBeInTheDocument()
    expect(screen.queryByRole('rowheader', { name: /Sight Words/ })).not.toBeInTheDocument()
    expect(within(screen.getByRole('combobox', { name: 'Game to add' })).getByRole('option', { name: 'Sight Words (sight-words)' })).toBeInTheDocument()
  })

  it('keeps the game when the person cancels', async () => {
    await renderEnglish('user')
    await userEvent.click(within(rowOf('Sight Words')).getByRole('button', { name: 'Remove Sight Words' }))
    await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())
    expect(screen.getByRole('rowheader', { name: /Sight Words/ })).toBeInTheDocument()
  })
})

describe('ManifestPage: read only for contributors (Git Issue 123, US5)', () => {
  it('says contributors have read-only access and shows no control', async () => {
    await renderEnglish('contributor')
    expect(screen.getByText('Contributors have read-only access to manifests.')).toBeInTheDocument()
    expect(screen.queryByRole('combobox', { name: / version of / })).not.toBeInTheDocument()
    expect(screen.queryByRole('combobox', { name: 'Game to add' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^Remove/ })).not.toBeInTheDocument()
    expect(screen.queryByText('Add a game')).not.toBeInTheDocument()
  })

  it('shows editors no read-only line', async () => {
    await renderEnglish('admin')
    expect(screen.queryByText('Contributors have read-only access to manifests.')).not.toBeInTheDocument()
  })
})

const panelOf = (name: string) => within(screen.getByRole('region', { name }))
const listLink = (name: RegExp) => within(screen.getByRole('navigation', { name: 'Manifests list' })).findByRole('link', { name })

describe('ManifestPage: name and description (Git Issue 116, US2)', () => {
  it('lets an editor rename and describe the manifest; the header and the list follow', async () => {
    const { controls } = await renderEnglish('user')
    await userEvent.click(panelOf('English').getByRole('button', { name: 'Edit name and description' }))
    const dialog = await screen.findByRole('dialog', { name: 'Name and description' })
    const name = within(dialog).getByRole('textbox', { name: 'Name' })
    expect(name).toHaveValue('English')
    expect(await axe(document.body)).toHaveNoViolations()
    await userEvent.clear(name)
    await userEvent.type(name, 'English main')
    await userEvent.type(within(dialog).getByRole('textbox', { name: 'Description (optional)' }), 'All English devices')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save' }))
    await screen.findByRole('heading', { level: 2, name: 'English main' })
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByText('All English devices')).toBeInTheDocument()
    expect(screen.getByText(/Version 2 · changed/)).toBeInTheDocument()
    expect(await listLink(/^English main/)).toBeInTheDocument()
    expect(controls.db.gameManifests.find((m) => m.langCode === 'en' && m.purpose === 'language')?.version).toBe(2)
  })

  it('asks for a name, and sends nothing when nothing changed', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    const update = jest.spyOn(mock.api.gameManifests, 'update')
    await renderEnglish('user', () => mock)
    await userEvent.click(screen.getByRole('button', { name: 'Edit name and description' }))
    const dialog = await screen.findByRole('dialog', { name: 'Name and description' })
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    await userEvent.click(screen.getByRole('button', { name: 'Edit name and description' }))
    const again = await screen.findByRole('dialog', { name: 'Name and description' })
    await userEvent.clear(within(again).getByRole('textbox', { name: 'Name' }))
    await userEvent.click(within(again).getByRole('button', { name: 'Save' }))
    expect(within(again).getByRole('alert')).toHaveTextContent('Give the manifest a name.')
    expect(update).not.toHaveBeenCalled()
  })

  it('reads the manifest again when someone else changed it', async () => {
    await renderEnglish('user', (m) => ({
      ...m,
      api: { ...m.api, gameManifests: { ...m.api.gameManifests, update: () => Promise.reject(new ApiError('The manifest changed.', 409, { code: 'MANIFEST_CHANGED' })) } },
    }))
    await userEvent.click(screen.getByRole('button', { name: 'Edit name and description' }))
    const dialog = await screen.findByRole('dialog', { name: 'Name and description' })
    await userEvent.type(within(dialog).getByRole('textbox', { name: 'Name' }), ' 2')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save' }))
    expect(await screen.findByText('Someone else changed this manifest. It was loaded again, so check it and try again.')).toBeInTheDocument()
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  })

  it("keeps the dialog open with what was typed and the API's reason when it refuses", async () => {
    await renderEnglish('user', (m) => ({
      ...m,
      api: { ...m.api, gameManifests: { ...m.api.gameManifests, update: () => Promise.reject(new ApiError('That name is taken.', 409, { code: 'NAME_TAKEN' })) } },
    }))
    await userEvent.click(screen.getByRole('button', { name: 'Edit name and description' }))
    const dialog = await screen.findByRole('dialog', { name: 'Name and description' })
    await userEvent.type(within(dialog).getByRole('textbox', { name: 'Name' }), ' 2')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save' }))
    expect(await within(dialog).findByRole('alert')).toHaveTextContent("Couldn't save the name and description: That name is taken.")
    expect(screen.getByRole('dialog', { name: 'Name and description' })).toBe(dialog)
    expect(within(dialog).getByRole('textbox', { name: 'Name' })).toHaveValue('English 2')
    expect(within(dialog).getByRole('button', { name: 'Save' })).toBeEnabled()
  })

  it('offers contributors no edit', async () => {
    await renderEnglish('contributor')
    expect(screen.queryByRole('button', { name: 'Edit name and description' })).not.toBeInTheDocument()
  })
})

describe('ManifestPage: deleting a manifest (Git Issue 116, US2)', () => {
  async function renderStudy(role: Role = 'user') {
    const mock = createMockApi({ signedInAs: 'user' })
    const study = await mock.api.gameManifests.create({ purpose: 'study', langCode: 'en', name: 'Grade 1 study' })
    mock.controls.signInAs(role)
    const view = renderSection(routes, { url: `/manifests/${study.id}`, role, mock })
    await loaded('Grade 1 study')
    return { ...view, study }
  }

  it('asks first, then deletes a study manifest and shows the list without it, with focus on the list', async () => {
    const { router, controls, study } = await renderStudy()
    await userEvent.click(panelOf('Grade 1 study').getByRole('button', { name: 'Delete manifest' }))
    const dialog = await screen.findByRole('alertdialog', { name: 'Delete Grade 1 study?' })
    expect(dialog).toHaveTextContent("Its games list goes with it. Language manifests aren't affected.")
    expect(await axe(document.body)).toHaveNoViolations()
    await userEvent.click(within(dialog).getByRole('button', { name: 'Delete' }))
    expect(await screen.findByText('Manifest deleted')).toBeInTheDocument()
    await waitFor(() => expect(router.state.location.pathname).toBe('/manifests'))
    await waitFor(() => expect(screen.queryByRole('link', { name: /Grade 1 study/ })).not.toBeInTheDocument())
    // The panel that had focus is gone: focus goes to the list, not to the page's body.
    await waitFor(() => expect(screen.getByRole('navigation', { name: 'Manifests list' })).toHaveFocus())
    expect(controls.db.gameManifests.some((m) => m.id === study.id)).toBe(false)
  })

  it('stays on another manifest chosen while the delete was running', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    const study = await mock.api.gameManifests.create({ purpose: 'study', langCode: 'en', name: 'Grade 1 study' })
    let removing = false
    let finish: () => void = () => undefined
    const staged = {
      ...mock,
      api: {
        ...mock.api,
        gameManifests: {
          ...mock.api.gameManifests,
          remove: (id: string, expectedVersion: number) =>
            new Promise<void>((resolve, reject) => {
              removing = true
              finish = () => void mock.api.gameManifests.remove(id, expectedVersion).then(resolve, reject)
            }),
        },
      },
    }
    const { router } = renderSection(routes, { url: `/manifests/${study.id}`, role: 'user', mock: staged })
    await loaded('Grade 1 study')
    await userEvent.click(screen.getByRole('button', { name: 'Delete manifest' }))
    await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Delete' }))
    await waitFor(() => expect(removing).toBe(true))
    const english = await listLink(/^English/)
    const englishPath = english.getAttribute('href')
    await userEvent.click(english)
    await loaded('English')
    finish()
    expect(await screen.findByText('Manifest deleted')).toBeInTheDocument()
    await new Promise((resolve) => setTimeout(resolve, 50))
    expect(router.state.location.pathname).toBe(englishPath)
    expect(screen.getByRole('heading', { level: 2, name: 'English' })).toBeInTheDocument()
  })

  it('keeps it when the person cancels', async () => {
    const { controls, study } = await renderStudy()
    await userEvent.click(screen.getByRole('button', { name: 'Delete manifest' }))
    await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())
    expect(controls.db.gameManifests.some((m) => m.id === study.id)).toBe(true)
  })

  it('keeps a manifest groups list, and names them with links (Git Issue 65, FR-012)', async () => {
    const { api, study, container } = await renderStudy()
    const north = (await api.groups.list()).find((g) => g.code === 'pilot-north')
    if (!north) throw new Error('the seed has a group')
    await api.groups.give(north.id, study.id, north.version)
    const arm = await api.groups.create({ code: 'arm-a', name: 'Arm A' })
    await api.groups.give(arm.id, study.id, arm.version)
    const remove = async () => {
      await userEvent.click(screen.getByRole('button', { name: 'Delete manifest' }))
      await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Delete' }))
    }
    await remove()
    const alert = within(await screen.findByRole('alert'))
    expect(alert.getByText(/^This manifest wasn't deleted: groups get it\. Take it away from each one first\. If a group is closed, reopen it, take the manifest away and close it again\./)).toBeInTheDocument()
    expect(alert.getAllByRole('link').map((l) => [l.textContent, l.getAttribute('href')])).toEqual([
      ['Pilot schools, north', `/groups/${north.id}`],
      ['Arm A', `/groups/${arm.id}`],
    ])
    expect(panelOf('Grade 1 study').getByRole('button', { name: 'Delete manifest' })).toBeInTheDocument()
    expect(await axe(container)).toHaveNoViolations()
    // Any other reason is the usual message, and the names go with the next change.
    jest.spyOn(api.gameManifests, 'remove').mockRejectedValueOnce(new ApiError('Boom', 500))
    await remove()
    expect(await screen.findByText("Couldn't delete the manifest: Boom")).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Arm A' })).not.toBeInTheDocument()
  })

  it('offers no delete for a language manifest, nor to contributors', async () => {
    const view = await renderEnglish('user')
    expect(screen.queryByRole('button', { name: 'Delete manifest' })).not.toBeInTheDocument()
    view.unmount()
    await renderStudy('contributor')
    expect(screen.queryByRole('button', { name: 'Delete manifest' })).not.toBeInTheDocument()
  })
})

describe('ManifestPage: switching a game on or off (Git Issue 116, US3)', () => {
  it('lets an editor switch a game off and on again; the version goes up each time', async () => {
    const { container } = await renderEnglish('user')
    const row = () => within(rowOf('Feed The Monster'))
    expect(row().getByText('Ships')).toBeInTheDocument()
    await userEvent.click(row().getByRole('button', { name: 'Switch Feed The Monster off' }))
    expect(await screen.findByText('Feed The Monster switched off')).toBeInTheDocument()
    await waitFor(() => expect(row().getByText('Off')).toBeInTheDocument())
    expect(screen.getByText(/Version 2 · changed/)).toBeInTheDocument()
    expect(await axe(container)).toHaveNoViolations()
    await userEvent.click(row().getByRole('button', { name: 'Switch Feed The Monster on' }))
    expect(await screen.findByText('Feed The Monster switched on')).toBeInTheDocument()
    await waitFor(() => expect(row().getByText('Ships')).toBeInTheDocument())
    expect(screen.getByText(/Version 3 · changed/)).toBeInTheDocument()
  })

  it("shows that the manifest doesn't exist, and reads the list again, when a write finds it gone", async () => {
    let reads = 0
    let lists = 0
    await renderEnglish('user', (m) => ({
      ...m,
      api: {
        ...m.api,
        gameManifests: {
          ...m.api.gameManifests,
          list: () => {
            lists += 1
            return m.api.gameManifests.list()
          },
          get: (id) => {
            reads += 1
            return reads === 1 ? m.api.gameManifests.get(id) : Promise.reject(new ApiError('Not found', 404))
          },
          changeEntry: () => Promise.reject(new ApiError('Not found', 404)),
        },
      },
    }))
    const listsBefore = lists
    await userEvent.click(within(rowOf('Feed The Monster')).getByRole('button', { name: 'Switch Feed The Monster off' }))
    expect(await screen.findByText(/This manifest doesn't exist\./)).toBeInTheDocument()
    await waitFor(() => expect(lists).toBe(listsBefore + 1))
  })

  it('shows contributors "Off" with no switch', async () => {
    await renderEnglish('contributor', undefined, async (m, id) => {
      m.controls.signInAs('user')
      await m.api.gameManifests.changeEntry(id, 'feed-the-monster', { enabled: false }, 1)
      m.controls.signInAs('contributor')
    })
    expect(within(rowOf('Feed The Monster')).getByText('Off')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^Switch / })).not.toBeInTheDocument()
  })
})

describe('ManifestPage: retitling a game (Git Issue 116, US3)', () => {
  it('lets an editor give a game its own title, and an empty title brings back the default', async () => {
    await renderEnglish('user')
    await userEvent.click(within(rowOf('Feed The Monster')).getByRole('button', { name: 'Rename Feed The Monster' }))
    const dialog = await screen.findByRole('dialog', { name: 'Title of Feed The Monster' })
    expect(dialog).toHaveTextContent('Leave it empty to use the default title, "Feed The Monster".')
    expect(await axe(document.body)).toHaveNoViolations()
    await userEvent.type(within(dialog).getByRole('textbox', { name: 'Title' }), 'Monster Feast')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save' }))
    expect(await screen.findByText('Title saved')).toBeInTheDocument()
    expect(screen.getByRole('rowheader', { name: /Monster Feast/ })).toBeInTheDocument()
    await userEvent.click(within(rowOf('Monster Feast')).getByRole('button', { name: 'Rename Monster Feast' }))
    const again = await screen.findByRole('dialog', { name: 'Title of Monster Feast' })
    const title = within(again).getByRole('textbox', { name: 'Title' })
    expect(title).toHaveValue('Monster Feast')
    await userEvent.clear(title)
    await userEvent.click(within(again).getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(screen.getByRole('rowheader', { name: /Feed The Monster/ })).toBeInTheDocument())
    expect(screen.getByText(/Version 3 · changed/)).toBeInTheDocument()
  })

  it("keeps the dialog open with what was typed and the API's reason when it refuses", async () => {
    await renderEnglish('user', (m) => ({
      ...m,
      api: { ...m.api, gameManifests: { ...m.api.gameManifests, changeEntry: () => Promise.reject(new ApiError('That title is too long.', 422, { code: 'VALIDATION' })) } },
    }))
    await userEvent.click(within(rowOf('Feed The Monster')).getByRole('button', { name: 'Rename Feed The Monster' }))
    const dialog = await screen.findByRole('dialog', { name: 'Title of Feed The Monster' })
    await userEvent.type(within(dialog).getByRole('textbox', { name: 'Title' }), 'Monster Feast')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save' }))
    expect(await within(dialog).findByRole('alert')).toHaveTextContent("Couldn't save the title: That title is too long.")
    expect(screen.getByRole('dialog', { name: 'Title of Feed The Monster' })).toBe(dialog)
    expect(within(dialog).getByRole('textbox', { name: 'Title' })).toHaveValue('Monster Feast')
    expect(within(dialog).getByRole('button', { name: 'Save' })).toBeEnabled()
  })

  it('offers contributors no rename', async () => {
    await renderEnglish('contributor')
    expect(screen.queryByRole('button', { name: /^Rename / })).not.toBeInTheDocument()
  })
})

describe('ManifestPage: reordering games (Git Issue 116, US3)', () => {
  const titles = () => within(screen.getByRole('table')).getAllByRole('rowheader').map((h) => within(h).getAllByText(/./)[0]?.textContent)

  it('lets an editor move a game up and down, keeping focus on the moved game', async () => {
    await renderEnglish('user')
    const [first, second] = titles()
    if (!first || !second) throw new Error('two games')
    expect(screen.queryByRole('button', { name: `Move ${first} up` })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: `Move ${titles().at(-1) ?? ''} down` })).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: `Move ${second} up` }))
    expect(await screen.findByText(`${second} moved up`)).toBeInTheDocument()
    await waitFor(() => expect(titles().slice(0, 2)).toEqual([second, first]))
    expect(screen.getByText(/Version 2 · changed/)).toBeInTheDocument()
    // First now: its up button is gone, so focus goes to its down button.
    await waitFor(() => expect(screen.getByRole('button', { name: `Move ${second} down` })).toHaveFocus())
    await userEvent.click(screen.getByRole('button', { name: `Move ${second} down` }))
    await waitFor(() => expect(titles().slice(0, 2)).toEqual([first, second]))
    await waitFor(() => expect(screen.getByRole('button', { name: `Move ${second} down` })).toHaveFocus())
  })

  it('keeps focus on the moved game when another game has the same title', async () => {
    await renderEnglish('user', undefined, async (m, id) => {
      const manifest = await m.api.gameManifests.get(id)
      const [first, second] = manifest.entries
      if (!first || !second) throw new Error('two games')
      await m.api.gameManifests.changeEntry(id, second.appKey, { title: first.title }, manifest.version)
    })
    const rows = () => within(screen.getByRole('table')).getAllByRole('row').slice(1)
    const [, secondRow] = rows()
    if (!secondRow) throw new Error('two games')
    await userEvent.click(within(secondRow).getByRole('button', { name: /^Move .* up$/ }))
    await waitFor(() => expect(screen.getByText(/Version 3 · changed/)).toBeInTheDocument())
    const [firstRow] = rows()
    if (!firstRow) throw new Error('two games')
    await waitFor(() => expect(within(firstRow).getByRole('button', { name: /^Move .* down$/ })).toHaveFocus())
  })

  it('offers contributors no move', async () => {
    await renderEnglish('contributor')
    expect(screen.queryByRole('button', { name: /^Move / })).not.toBeInTheDocument()
  })
})

describe('ManifestPage: language library assets delivered (Git Issue 116, US4)', () => {
  const ASSETS: LanguageAssets = {
    langCode: 'sw',
    published: true,
    assets: [
      { key: 'sw.grapheme.a', type: 'grapheme', size: 10 },
      { key: 'sw.word.paka', type: 'word', size: 5 },
      { key: 'sw.word.mbwa', type: 'word', size: 5 },
    ],
    estimate: { bytes: 20, unknownSizes: 0, note: 'Library assets only.' },
    apps: [
      {
        appId: 'wg::sw',
        engine: 'wg',
        book: null,
        title: 'Word Garden',
        status: 'blocking',
        message: null,
        rules: [{ key: 'w', label: 'Words with audio', assetType: 'word', needed: 10, matching: 2, passing: 2, short: 8, status: 'blocking', note: null, failing: [] }],
      },
    ],
  }

  function renderWithAssets(languageAssets: () => Promise<LanguageAssets>, manifest: GameManifest = FIXTURE) {
    const mock = createMockApi({ signedInAs: 'contributor' })
    const staged = {
      ...mock,
      api: {
        ...mock.api,
        gameManifests: { ...mock.api.gameManifests, get: () => Promise.resolve(manifest) },
        requirements: { ...mock.api.requirements, languageAssets },
      },
    }
    return renderSection(routes, { url: `/manifests/${FIXTURE.id}`, role: 'contributor', mock: staged })
  }

  const card = () => within(screen.getByRole('region', { name: 'Language library assets delivered' }))

  it("counts the language's asset set by type and says what this manifest's games are short of", async () => {
    const { container } = renderWithAssets(() => Promise.resolve(ASSETS))
    await loaded()
    await waitFor(() => expect(card().getByText('Letters')).toBeInTheDocument())
    expect(card().getByRole('list', { name: 'Library items by type' })).toHaveTextContent('Letters1Words2')
    expect(card().getByText('The library items that Swahili’s games that ship need and its live content uses, counted for the language, not for this manifest alone.')).toBeInTheDocument()
    expect(card().getByRole('list', { name: 'What is missing' })).toHaveTextContent('Word Garden: Words with audio — 8 short (2 of 10 words)')
    expect(card().getByText('1 game of this manifest is not checked: it is switched off, or not among the games Swahili ships.')).toBeInTheDocument()
    expect(card().queryByText(/download/i)).not.toBeInTheDocument()
    expect(await axe(container)).toHaveNoViolations()
  })

  it('says nothing is missing and that every game is checked when it is so', async () => {
    const [wordGarden] = FIXTURE.entries
    if (!wordGarden) throw new Error('a game')
    const complete = ASSETS.apps.map((a) => ({ ...a, rules: a.rules.map((r) => ({ ...r, matching: 10, passing: 10, short: 0, status: 'complete' as const })) }))
    renderWithAssets(() => Promise.resolve({ ...ASSETS, apps: complete }), { ...FIXTURE, entries: [wordGarden] })
    await loaded()
    expect(await card().findByText('Nothing is missing for the 1 game checked.')).toBeInTheDocument()
    expect(card().getByText('Every game of this manifest is checked.')).toBeInTheDocument()
    expect(card().queryByRole('list', { name: 'What is missing' })).not.toBeInTheDocument()
  })

  it('says only that the language has no asset set when it has none', async () => {
    renderWithAssets(() => Promise.resolve({ ...ASSETS, apps: [], assets: [] }))
    await loaded()
    expect(await card().findByText('Swahili has no asset set yet.')).toBeInTheDocument()
    expect(card().queryByText(/missing|checked|library items/)).not.toBeInTheDocument()
  })

  it('reads the asset set again after a change to the manifest', async () => {
    let reads = 0
    await renderEnglish('user', (m) => ({
      ...m,
      api: {
        ...m.api,
        requirements: {
          ...m.api.requirements,
          languageAssets: (code) => {
            reads += 1
            return m.api.requirements.languageAssets(code)
          },
        },
      },
    }))
    await waitFor(() => expect(reads).toBe(1))
    await userEvent.click(within(rowOf('Feed The Monster')).getByRole('button', { name: 'Switch Feed The Monster off' }))
    expect(await screen.findByText('Feed The Monster switched off')).toBeInTheDocument()
    await waitFor(() => expect(reads).toBe(2))
  })

  it('shows the reason with "Try again" when the asset set fails, and keeps the games', async () => {
    let calls = 0
    renderWithAssets(() => {
      calls += 1
      return calls === 1 ? Promise.reject(new ApiError('Boom', 500)) : Promise.resolve(ASSETS)
    })
    await loaded()
    expect(await card().findByText("Couldn't load the language's assets: Boom")).toBeInTheDocument()
    expect(screen.getByRole('rowheader', { name: /Word Garden/ })).toBeInTheDocument()
    await userEvent.click(card().getByRole('button', { name: "Try again: load the language's assets" }))
    expect(await card().findByText('Letters')).toBeInTheDocument()
  })
})

describe('ManifestPage: promote and move back (Git Issue 122, US2)', () => {
  const FTM_RULES = { note: '', rules: [{ key: 'letters', label: 'Letters', assetType: 'grapheme' as const, filter: {}, minCount: 3, allMustPass: false, validations: [] }], baseRevision: null }

  /** A study manifest of English in Development, with Feed The Monster in it unless `empty`. */
  async function renderStudy({ role = 'user', change = (m) => m, empty = false, shortOfAssets = false }: { readonly role?: Role; readonly change?: (mock: Mock) => Mock; readonly empty?: boolean; readonly shortOfAssets?: boolean } = {}) {
    const base = createMockApi({ signedInAs: 'admin' })
    const study = await base.api.gameManifests.create({ purpose: 'study', langCode: 'en', name: 'Grade 1 study' })
    if (!empty) await base.api.gameManifests.addEntry(study.id, 'feed-the-monster', 1)
    if (shortOfAssets) await base.api.requirements.save({ engineSlug: 'feed-the-monster', coreSlug: null }, FTM_RULES)
    base.controls.signInAs(role)
    const view = renderSection(routes, { url: `/manifests/${study.id}`, role, mock: change(base) })
    await loaded('Grade 1 study')
    return { ...view, study }
  }

  const header = () => panelOf('Grade 1 study').getByRole('heading', { level: 2, name: 'Grade 1 study' }).parentElement

  it('promotes after a confirmation that says what happens, then moves it back; the header and the list follow, and focus moves to the other action', async () => {
    await renderStudy()
    expect(header()).toHaveTextContent(/Development$/)
    await userEvent.click(panelOf('Grade 1 study').getByRole('button', { name: 'Promote to QA' }))
    const promote = await screen.findByRole('alertdialog', { name: 'Promote Grade 1 study to QA?' })
    expect(promote).toHaveTextContent('Its games that ship must pass their asset check.')
    expect(await axe(document.body)).toHaveNoViolations()
    await userEvent.click(within(promote).getByRole('button', { name: 'Promote to QA' }))
    expect(await screen.findByText('Promoted to QA')).toBeInTheDocument()
    await waitFor(() => expect(header()).toHaveTextContent(/QA$/))
    await waitFor(() => expect(panelOf('Grade 1 study').getByRole('button', { name: 'Move back to Development' })).toHaveFocus())
    expect(await listLink(/^Grade 1 study/)).toHaveTextContent(/^Grade 1 studyQA/)
    await userEvent.click(panelOf('Grade 1 study').getByRole('button', { name: 'Move back to Development' }))
    const back = await screen.findByRole('alertdialog', { name: 'Move Grade 1 study back to Development?' })
    expect(await axe(document.body)).toHaveNoViolations()
    await userEvent.click(within(back).getByRole('button', { name: 'Move back' }))
    expect(await screen.findByText('Moved back to Development')).toBeInTheDocument()
    await waitFor(() => expect(panelOf('Grade 1 study').getByRole('button', { name: 'Promote to QA' })).toHaveFocus())
    expect(header()).toHaveTextContent(/Development$/)
  })

  it('reads the manifest again after a state change, so an answer without the checks does not blank the check chips', async () => {
    const withoutChecks = (m: GameManifest): GameManifest => ({ ...m, entries: m.entries.map((e) => ({ ...e, check: null })) })
    await renderStudy({
      change: (m) => ({
        ...m,
        api: {
          ...m.api,
          gameManifests: {
            ...m.api.gameManifests,
            promote: async (id, version) => withoutChecks(await m.api.gameManifests.promote(id, version)),
          },
        },
      }),
    })
    expect(panelOf('Grade 1 study').queryByText('Not checked')).not.toBeInTheDocument()
    await userEvent.click(panelOf('Grade 1 study').getByRole('button', { name: 'Promote to QA' }))
    await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Promote to QA' }))
    await waitFor(() => expect(header()).toHaveTextContent(/QA$/))
    expect(panelOf('Grade 1 study').queryByText('Not checked')).not.toBeInTheDocument()
  })

  it('sends nothing when the person cancels', async () => {
    const promote = jest.fn()
    await renderStudy({ change: (m) => ({ ...m, api: { ...m.api, gameManifests: { ...m.api.gameManifests, promote } } }) })
    await userEvent.click(panelOf('Grade 1 study').getByRole('button', { name: 'Promote to QA' }))
    await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())
    expect(promote).not.toHaveBeenCalled()
  })

  it('offers neither on a manifest in Production, nor to contributors', async () => {
    await renderEnglish('user')
    expect(panelOf('English').queryByRole('button', { name: /Promote to QA|Move back/ })).not.toBeInTheDocument()
    await renderStudy({ role: 'contributor' })
    expect(panelOf('Grade 1 study').queryByRole('button', { name: /Promote to QA|Move back/ })).not.toBeInTheDocument()
  })

  it('lists the games the cross-check refused, with a link to the language assets, and stays in Development', async () => {
    await renderStudy({ shortOfAssets: true })
    await userEvent.click(panelOf('Grade 1 study').getByRole('button', { name: 'Promote to QA' }))
    await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Promote to QA' }))
    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent("Couldn't promote it to QA: these games that ship fail their asset check.")
    expect(within(alert).getByRole('list', { name: 'Games that fail their asset check' })).toHaveTextContent('Feed The Monster: short of library assets')
    expect(within(alert).getByRole('link', { name: 'See the language assets' })).toHaveAttribute('href', '/inventory/requirements/language-assets?language=en')
    expect(header()).toHaveTextContent(/Development$/)
  })

  it('clears a refusal in the panel as the next change starts, even when that change is refused too', async () => {
    await renderStudy({
      shortOfAssets: true,
      change: (m) => ({
        ...m,
        api: { ...m.api, gameManifests: { ...m.api.gameManifests, changeEntry: () => Promise.reject(new ApiError('The store is down.', 503)) } },
      }),
    })
    await userEvent.click(panelOf('Grade 1 study').getByRole('button', { name: 'Promote to QA' }))
    await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Promote to QA' }))
    expect(await screen.findByRole('alert')).toHaveTextContent("Couldn't promote it to QA")
    await userEvent.click(panelOf('Grade 1 study').getByRole('button', { name: 'Switch Feed The Monster off' }))
    expect(await screen.findByText("Couldn't switch Feed The Monster off: The store is down.")).toBeInTheDocument()
    expect(screen.queryByText(/Couldn't promote it to QA/)).not.toBeInTheDocument()
  })

  it('says when no game ships', async () => {
    await renderStudy({ empty: true })
    await userEvent.click(panelOf('Grade 1 study').getByRole('button', { name: 'Promote to QA' }))
    await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Promote to QA' }))
    expect(await screen.findByRole('alert')).toHaveTextContent("Couldn't promote it to QA: no game of this manifest ships.")
  })

  it('reads the manifest again when its state changed meanwhile', async () => {
    let reads = 0
    await renderStudy({
      change: (m) => ({
        ...m,
        api: {
          ...m.api,
          gameManifests: {
            ...m.api.gameManifests,
            get: (id) => {
              reads += 1
              return m.api.gameManifests.get(id)
            },
            promote: () => Promise.reject(new ApiError('Only a manifest in development can be promoted', 409, { code: 'MANIFEST_NOT_IN_DEVELOPMENT', details: { state: 'qa' } })),
          },
        },
      }),
    })
    await userEvent.click(panelOf('Grade 1 study').getByRole('button', { name: 'Promote to QA' }))
    await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Promote to QA' }))
    expect(await screen.findByText('Someone else changed the state of this manifest. It was loaded again, so check it and try again.')).toBeInTheDocument()
    await waitFor(() => expect(reads).toBe(2))
  })
})

describe('ManifestPage: a manifest in QA cannot be changed (Git Issue 122, US3)', () => {
  async function renderHaitianCreole(change: (mock: Mock) => Mock = (m) => m) {
    const base = createMockApi({ signedInAs: 'user' })
    const manifest = (await base.api.gameManifests.list()).find((m) => m.langCode === 'haitian-creole')
    const view = renderSection(routes, { url: `/manifests/${manifest?.id ?? ''}`, role: 'user', mock: change(base) })
    await loaded('Haitian Creole')
    return view
  }

  it('offers an editor no change, says why, and still offers to move it back', async () => {
    const { container } = await renderHaitianCreole()
    const panel = panelOf('Haitian Creole')
    expect(panel.getByText("This manifest is in QA, so it can't be changed: QA keeps exactly what was promoted. Move it back to Development to change it.")).toBeInTheDocument()
    expect(panel.getByRole('button', { name: 'Move back to Development' })).toBeInTheDocument()
    expect(panel.queryByRole('combobox')).not.toBeInTheDocument()
    expect(panel.queryByRole('button', { name: /Edit name|Delete manifest|Add game|Switch|Rename|Remove|Move .* (up|down)/ })).not.toBeInTheDocument()
    expect(panel.getByText(/language manifest, in QA: the next Publish ships its games that ship/)).toBeInTheDocument()
    expect(await axe(container)).toHaveNoViolations()
  })

  it('says a language manifest in Development is skipped by the next Publish', async () => {
    render({ get: () => Promise.resolve({ ...FIXTURE, state: 'development' }) })
    await loaded()
    expect(screen.getByText(/language manifest, in Development: the next Publish skips Swahili/)).toBeInTheDocument()
  })

  it('reads the manifest again when a change finds it in QA (MANIFEST_IN_QA)', async () => {
    let reads = 0
    await renderEnglish('user', (m) => ({
      ...m,
      api: {
        ...m.api,
        gameManifests: {
          ...m.api.gameManifests,
          get: (id) => {
            reads += 1
            return m.api.gameManifests.get(id)
          },
          removeEntry: () => Promise.reject(new ApiError('This manifest is in QA', 409, { code: 'MANIFEST_IN_QA', details: { state: 'qa' } })),
        },
      },
    }))
    await userEvent.click(within(rowOf('Sight Words')).getByRole('button', { name: 'Remove Sight Words' }))
    await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Remove' }))
    expect(await screen.findByText("This manifest is in QA now, so it can't be changed. It was loaded again.")).toBeInTheDocument()
    await waitFor(() => expect(reads).toBe(2))
  })
})
