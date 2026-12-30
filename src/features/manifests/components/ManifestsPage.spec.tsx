import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'jest-axe'

import { ApiError, type GameManifestSummary } from '@/shared/api'
import { createMockApi } from '@/shared/api/mock/createMockApi'
import { renderSection } from '@/test/renderSection'

import { ManifestsPage } from './ManifestsPage'

/** The section's routes as `src/app/routes.tsx` has them: the page is the parent, a manifest its child address. */
const MANIFEST_ROUTES = [{ path: '/manifests', element: <ManifestsPage />, children: [{ index: true, element: null }, { path: ':id', element: null }] }]

type Mock = ReturnType<typeof createMockApi>

function render({ list, role = 'contributor', url = '/manifests', mock = createMockApi({ signedInAs: role }) }: {
  readonly list?: () => Promise<GameManifestSummary[]>
  readonly role?: 'contributor' | 'user'
  readonly url?: string
  readonly mock?: Mock
} = {}) {
  const staged = list ? { ...mock, api: { ...mock.api, gameManifests: { ...mock.api.gameManifests, list } } } : mock
  return renderSection(MANIFEST_ROUTES, { url, role, mock: staged })
}

async function loaded() {
  await screen.findByRole('heading', { level: 1, name: 'Manifests' })
  await waitFor(() => expect(screen.queryByText('Loading…')).not.toBeInTheDocument())
}

const listPanel = () => screen.getByRole('navigation', { name: 'Manifests list' })

describe('ManifestsPage: two panels (Git Issue 116, US1)', () => {
  it('lists the manifests grouped, language manifests first, each a link with its language and purpose; the right panel asks to choose one', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    const study = await mock.api.gameManifests.create({ purpose: 'study', langCode: 'en', name: 'Grade 1 study' })
    const { container } = render({ mock, role: 'contributor' })
    await loaded()
    const panel = within(listPanel())
    expect(panel.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual(['Language manifests', 'Other manifests'])
    const link = await panel.findByRole('link', { name: /Grade 1 study/ })
    expect(link).toHaveAttribute('href', `/manifests/${study.id}`)
    expect(link).toHaveTextContent('English · Study')
    expect(panel.getByRole('link', { name: /^English/ })).toHaveTextContent('English · Language manifest')
    expect(screen.getByText('Choose a manifest from the list.')).toBeInTheDocument()
    expect(await axe(container)).toHaveNoViolations()
  })

  it("shows each manifest's state in words after its name (Git Issue 122)", async () => {
    render()
    await loaded()
    const panel = within(listPanel())
    expect(panel.getByRole('link', { name: /^English/ })).toHaveTextContent(/^EnglishProduction/)
    expect(panel.getByRole('link', { name: /^Haitian Creole/ })).toHaveTextContent(/^Haitian CreoleQA/)
    expect(panel.getByRole('link', { name: /^Hindi/ })).toHaveTextContent(/^HindiDevelopment/)
  })

  it('opens a manifest from a deep link with its row current, and another one from the list without reading the list again', async () => {
    const mock = createMockApi({ signedInAs: 'contributor' })
    const [first, second] = await mock.api.gameManifests.list()
    if (!first || !second) throw new Error('the mock has two manifests')
    const list = jest.fn(() => mock.api.gameManifests.list())
    const { router, container } = render({ mock, list, url: `/manifests/${first.id}` })
    await screen.findByRole('heading', { level: 2, name: first.name })
    expect(within(listPanel()).getByRole('link', { current: 'page' })).toHaveAttribute('href', `/manifests/${first.id}`)
    expect(await axe(container)).toHaveNoViolations()
    await userEvent.click(within(listPanel()).getByRole('link', { name: new RegExp(`^${second.name}`) }))
    await screen.findByRole('heading', { level: 2, name: second.name })
    expect(within(listPanel()).getByRole('link', { current: 'page' })).toHaveAttribute('href', `/manifests/${second.id}`)
    expect(list).toHaveBeenCalledTimes(1)
    await router.navigate(-1)
    await screen.findByRole('heading', { level: 2, name: first.name })
  })

  it('shows one panel below the lg breakpoint (1200px), the list or the chosen manifest, and both panels from it', async () => {
    const original = window.matchMedia
    const queries: string[] = []
    let width = 1024
    // A viewport `width` px wide: a min-width or max-width query matches as a browser would.
    window.matchMedia = ((query: string) => {
      queries.push(query)
      const max = /max-width:\s*([\d.]+)px/.exec(query)
      const min = /min-width:\s*([\d.]+)px/.exec(query)
      const matches = (max ? width <= Number(max[1]) : true) && (min ? width >= Number(min[1]) : true)
      return { matches, media: query, onchange: null, addListener: () => undefined, removeListener: () => undefined, addEventListener: () => undefined, removeEventListener: () => undefined, dispatchEvent: () => false }
    }) as unknown as typeof window.matchMedia
    try {
      const mock = createMockApi({ signedInAs: 'contributor' })
      const [first] = await mock.api.gameManifests.list()
      if (!first) throw new Error('the mock has a manifest')
      const narrow = render({ mock, url: `/manifests/${first.id}` })
      await screen.findByRole('heading', { level: 2, name: first.name })
      expect(queries).toContain('(max-width:1199.95px)')
      expect(screen.getByRole('navigation', { name: 'Manifests list', hidden: true })).not.toBeVisible()
      await narrow.router.navigate('/manifests')
      await waitFor(() => expect(listPanel()).toBeVisible())
      expect(screen.queryByText('Choose a manifest from the list.')).not.toBeVisible()
      narrow.unmount()
      width = 1440
      render({ mock, url: `/manifests/${first.id}` })
      await screen.findByRole('heading', { level: 2, name: first.name })
      expect(listPanel()).toBeVisible()
    } finally {
      window.matchMedia = original
    }
  })

  it('shows the loading state, then the reason with "Try again" when the list fails, and loads it again', async () => {
    let calls = 0
    render({
      list: () => {
        calls += 1
        return calls === 1 ? Promise.reject(new ApiError('Boom', 500)) : Promise.resolve([])
      },
    })
    expect(await screen.findByText("Couldn't load the manifests: Boom")).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Try again: load the manifests' }))
    expect(await screen.findByText(/There are no manifests yet/)).toBeInTheDocument()
  })

  it('says there are none yet, and where they come from, with no manifest, and asks for no choice', async () => {
    render({ list: () => Promise.resolve([]) })
    await loaded()
    expect(screen.getByText(/Each language gets its language manifest when it is added on/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Languages' })).toHaveAttribute('href', '/languages')
    expect(screen.queryByText('Choose a manifest from the list.')).not.toBeInTheDocument()
  })

  it('says contributors have read-only access (US5)', async () => {
    render()
    await loaded()
    expect(screen.getByText('Contributors have read-only access to manifests.')).toBeInTheDocument()
  })

  it('shows editors no read-only line (US5)', async () => {
    render({ role: 'user' })
    await loaded()
    expect(screen.queryByText('Contributors have read-only access to manifests.')).not.toBeInTheDocument()
  })
})

describe('ManifestsPage: New manifest (Git Issue 116, US2)', () => {
  it('lets an editor create a study, pilot or other manifest of a language; it opens and the list shows it', async () => {
    const { controls } = render({ role: 'user' })
    await loaded()
    await userEvent.click(screen.getByRole('button', { name: 'New manifest' }))
    const dialog = await screen.findByRole('dialog', { name: 'New manifest' })
    const purpose = within(dialog).getByRole('combobox', { name: 'Purpose' })
    expect(within(purpose).getAllByRole('option').map((o) => o.textContent)).toEqual(['Study', 'Pilot', 'Other'])
    const language = within(dialog).getByRole('combobox', { name: 'Language' })
    await waitFor(() => expect(within(language).getByRole('option', { name: 'English (en)' })).toBeInTheDocument())
    expect(within(language).queryByRole('option', { name: /Bengali/ })).not.toBeInTheDocument()
    expect(await axe(document.body)).toHaveNoViolations()
    await userEvent.selectOptions(purpose, 'pilot')
    await userEvent.selectOptions(language, 'en')
    await userEvent.type(within(dialog).getByRole('textbox', { name: 'Name' }), 'Grade 1 pilot')
    await userEvent.type(within(dialog).getByRole('textbox', { name: 'Description (optional)' }), 'Pilot schools')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Create manifest' }))
    await screen.findByRole('heading', { level: 2, name: 'Grade 1 pilot' })
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(await within(listPanel()).findByRole('link', { name: /Grade 1 pilot/ })).toHaveAttribute('aria-current', 'page')
    expect(controls.db.gameManifests.find((m) => m.name === 'Grade 1 pilot')).toMatchObject({ purpose: 'pilot', langCode: 'en', description: 'Pilot schools' })
  })

  it('asks for a name before sending anything', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    const create = jest.spyOn(mock.api.gameManifests, 'create')
    render({ role: 'user', mock })
    await loaded()
    await userEvent.click(screen.getByRole('button', { name: 'New manifest' }))
    const dialog = await screen.findByRole('dialog', { name: 'New manifest' })
    await userEvent.click(within(dialog).getByRole('button', { name: 'Create manifest' }))
    expect(within(dialog).getByRole('alert')).toHaveTextContent('Give the manifest a name.')
    expect(create).not.toHaveBeenCalled()
  })

  it("keeps the dialog open with the API's reason when it refuses", async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    jest.spyOn(mock.api.gameManifests, 'create').mockRejectedValue(new ApiError('English is retired.', 409, { code: 'LANGUAGE_RETIRED' }))
    render({ role: 'user', mock })
    await loaded()
    await userEvent.click(screen.getByRole('button', { name: 'New manifest' }))
    const dialog = await screen.findByRole('dialog', { name: 'New manifest' })
    await userEvent.type(within(dialog).getByRole('textbox', { name: 'Name' }), 'Late study')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Create manifest' }))
    expect(await within(dialog).findByRole('alert')).toHaveTextContent("Couldn't create the manifest: English is retired.")
  })

  it('stays open while the manifest is made, whatever asks it to close, and can be closed again after a refusal', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    let refuse!: (reason: Error) => void
    jest.spyOn(mock.api.gameManifests, 'create').mockReturnValueOnce(new Promise((_done, fail) => (refuse = fail)))
    render({ role: 'user', mock })
    await loaded()
    await userEvent.click(screen.getByRole('button', { name: 'New manifest' }))
    const dialog = within(await screen.findByRole('dialog', { name: 'New manifest' }))
    await userEvent.type(dialog.getByRole('textbox', { name: 'Name' }), 'Late study')
    await userEvent.click(dialog.getByRole('button', { name: 'Create manifest' }))
    expect(dialog.getByRole('button', { name: 'Cancel' })).toBeDisabled()
    await userEvent.keyboard('{Escape}')
    expect(screen.getByRole('dialog', { name: 'New manifest' })).toBeInTheDocument()
    refuse(new ApiError('Boom', 500))
    expect(await dialog.findByRole('alert')).toHaveTextContent("Couldn't create the manifest: Boom")
    await userEvent.click(dialog.getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  })

  it('offers contributors no "New manifest" (US5)', async () => {
    render()
    await loaded()
    expect(screen.queryByRole('button', { name: 'New manifest' })).not.toBeInTheDocument()
  })
})
