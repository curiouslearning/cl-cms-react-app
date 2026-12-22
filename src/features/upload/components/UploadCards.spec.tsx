import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { ApiError, type CoreUpload, type EngineUpload, type InventoryItem, type LanguagePackUpload, type PackageUploadResult } from '@/shared/api'
import { createMockApi } from '@/shared/api/mock/createMockApi'
import { renderRoute } from '@/test/render'

import { UploadPage } from './UploadPage'

const zip = (name = 'pack.zip', size = 3000) => new File([new Uint8Array(size)], name, { type: 'application/zip' })
const png = (size = 8, name = 'icon.png') => new File([new Uint8Array(size)], name, { type: 'image/png' })
const card = (name: string) => screen.findByRole('region', { name }).then((el) => within(el))
const render = (role: 'user' | 'contributor' = 'user') => renderRoute(<UploadPage />, { path: '/upload', role })
const LANG_CARD = 'Upload language pack (ZIP + app icon)'
const ICON_HINT = 'Needed for every new version. Without it, the app is hidden from learners.'
const TWO_MB = 2 * 1024 * 1024

/** The page with `uploadLanguagePack` replaced (by default a spy that delegates to the mock), as the T040 test does. */
function renderWithLangUpload(impl?: (u: LanguagePackUpload) => Promise<InventoryItem>) {
  const { api, controls } = createMockApi({ signedInAs: 'user' })
  const uploadLanguagePack = jest.fn(impl ?? ((u: LanguagePackUpload) => api.uploads.uploadLanguagePack(u)))
  renderRoute(<UploadPage />, { path: '/upload', role: 'user', api: { ...api, uploads: { ...api.uploads, uploadLanguagePack } }, controls })
  return { uploadLanguagePack, controls }
}

/** Fills the language pack card for a two-tier engine, everything but the icon. */
async function fillLanguagePack() {
  const lang = await card(LANG_CARD)
  await userEvent.selectOptions(lang.getByLabelText('Initialized engine'), 'feed-the-monster — no core')
  await userEvent.selectOptions(lang.getByLabelText('Language'), 'zu')
  await userEvent.upload(lang.getByLabelText('ZIP file'), zip())
  return lang
}

describe('upload forms (US5)', () => {
  it('prefills engine metadata from an initialized engine', async () => {
    render()
    const engine = await card('Upload engine game ZIP')
    await userEvent.selectOptions(engine.getByLabelText('Reserved engine slug'), 'word-garden')
    expect(engine.getByLabelText('Title (required on first upload)')).toHaveValue('Word Garden')
    expect(engine.getByLabelText('URL template (required on first upload)')).toHaveValue('https://wg.example.org/{book}/?cr_lang={lang}')
    expect(engine.getByLabelText('Has core level?')).toHaveValue('true')
    expect(engine.getByLabelText('Orientation')).toHaveValue('landscape')
  })

  it('asks for a ZIP before uploading anything', async () => {
    const { controls } = render()
    const engine = await card('Upload engine game ZIP')
    await userEvent.selectOptions(engine.getByLabelText('Reserved engine slug'), 'word-garden')
    await userEvent.click(engine.getByRole('button', { name: 'Upload engine' }))
    expect(screen.getByText('Choose a ZIP')).toBeInTheDocument()
    expect(controls.db.items).toHaveLength(19)
  })

  // Git Issue 83 (restated 22 Dec 2026): a contributor signed in no longer uploads; upload tokens still do, on the API.
  it('shows a contributor the slug cards only, and says who uploads', async () => {
    render('contributor')
    expect(await screen.findByRole('region', { name: 'Create engine slug' })).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Create core slug' })).toBeInTheDocument()
    expect(screen.getByText('Signed in, only an editor or an admin uploads a ZIP here. Contributors reserve slugs here, and an upload token still uploads through the API.')).toBeInTheDocument()
    for (const name of ['Upload engine game ZIP', 'Upload core content ZIP', LANG_CARD]) expect(screen.queryByRole('region', { name })).not.toBeInTheDocument()
  })

  it('initializes a reserved engine with its first upload', async () => {
    const { controls } = render()
    const engine = await card('Upload engine game ZIP')
    await userEvent.selectOptions(engine.getByLabelText('Reserved engine slug'), 'number-hop')
    await userEvent.type(engine.getByLabelText('Title (required on first upload)'), 'Number Hop')
    await userEvent.type(engine.getByLabelText('URL template (required on first upload)'), 'https://hop/?cr_lang={{lang}')
    await userEvent.selectOptions(engine.getByLabelText('Orientation'), 'auto')
    await userEvent.upload(engine.getByLabelText('ZIP file'), zip())
    await userEvent.click(engine.getByRole('button', { name: 'Upload engine' }))
    // Git Issue 148: an upload changes no manifest; Publish ships the pinned versions.
    expect(await screen.findByText("Engine uploaded (v1). Publish doesn't ship it until a manifest pins it: move the pin to it, or add the game, on Manifests.")).toBeInTheDocument()
    expect(screen.queryByText(/goes live/)).not.toBeInTheDocument()
    expect(controls.db.engines.find((e) => e.slug === 'number-hop')).toMatchObject({ title: 'Number Hop', orientation: 'auto' })
    expect(controls.db.items.find((i) => i.engineSlug === 'number-hop')).toMatchObject({ kind: 'engine', status: 'development', version: 1 })
  })

  it('preselects a newly reserved engine slug in the engine upload', async () => {
    render()
    const reserve = await card('Create engine slug')
    await userEvent.type(reserve.getByLabelText('New engine slug'), 'math-race')
    await userEvent.click(reserve.getByRole('button', { name: 'Create engine slug' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Reserve' }))
    const engine = await card('Upload engine game ZIP')
    await waitFor(() => expect(engine.getByLabelText('Reserved engine slug')).toHaveValue('math-race'))
    expect(within(engine.getByLabelText('Reserved engine slug')).getByRole('option', { name: 'math-race — reserved, first upload needed' })).toBeInTheDocument()
  })

  it('uploads core content for a reserved core', async () => {
    const { controls } = render()
    const core = await card('Upload core content ZIP')
    expect(core.getByLabelText('Reserved core slug')).toBeDisabled()
    await userEvent.selectOptions(core.getByLabelText('Initialized core-level engine'), 'story-reader')
    await userEvent.selectOptions(core.getByLabelText('Reserved core slug'), 'moon-song')
    await userEvent.type(core.getByLabelText('Core title'), 'Moon Song')
    await userEvent.upload(core.getByLabelText('ZIP file'), zip())
    await userEvent.click(core.getByRole('button', { name: 'Upload core content' }))
    expect(await screen.findByText("Core content uploaded (v1). Publish doesn't ship it until a manifest pins it: move the pin to it, or add the game, on Manifests.")).toBeInTheDocument()
    expect(controls.db.cores.find((c) => c.slug === 'moon-song')?.title).toBe('Moon Song')
  })

  it('uploads a language pack with an icon, and needs a language', async () => {
    const { uploadLanguagePack, controls } = renderWithLangUpload()
    const lang = await card(LANG_CARD)
    await userEvent.selectOptions(lang.getByLabelText('Initialized engine'), 'feed-the-monster — no core')
    expect(lang.getByLabelText('Reserved core slug (required for core-level engines)')).toBeDisabled()
    await userEvent.upload(lang.getByLabelText('ZIP file'), zip())
    await userEvent.click(lang.getByRole('button', { name: 'Upload language pack' }))
    // Git Issue 150: Languages is a page of the sidebar, not a tab.
    expect(screen.getByText('Pick a language (add new ones on the Languages page)')).toBeInTheDocument()
    expect(lang.getByRole('link', { name: 'Languages page' })).toHaveAttribute('href', '/languages')
    expect(lang.getByText(/Languages are managed on the/)).toBeInTheDocument()

    await userEvent.selectOptions(lang.getByLabelText('Language'), 'zu')
    await userEvent.upload(lang.getByLabelText('App icon (PNG)'), png())
    await userEvent.click(lang.getByRole('button', { name: 'Upload language pack' }))
    // Git Issue 148: a pack waits for its language's manifest, whether the game is in it (move the pin) or not (add it).
    expect(
      await screen.findByText("Language pack uploaded (v1). Publish doesn't ship it until Zulu's manifest pins it: move the pin to it, or add the game, on Manifests."),
    ).toBeInTheDocument()
    // AC3 (spec 019): the icon is sent with the pack; the mock's stored hasIcon alone would not prove it.
    expect(uploadLanguagePack).toHaveBeenCalledWith(expect.objectContaining({ langCode: 'zu', icon: expect.any(File) }))
    expect(controls.db.items.find((i) => i.langCode === 'zu')).toMatchObject({ engineSlug: 'feed-the-monster', hasIcon: true, status: 'development' })
    expect(lang.getByLabelText('ZIP file')).toHaveProperty('value', '')
    expect(lang.getByLabelText('App icon (PNG)')).toHaveProperty('value', '')
  })

  it('does not offer retired languages for a language pack (spec 017)', async () => {
    render()
    const lang = await card(LANG_CARD)
    const options = within(lang.getByLabelText('Language')).getAllByRole('option').map((o) => o.textContent)
    expect(options.some((o) => o?.includes('Bengali'))).toBe(false)
    expect(options.some((o) => o?.includes('Zulu'))).toBe(true)
  })

  it('requires a core for core-level engines', async () => {
    render()
    const lang = await card(LANG_CARD)
    await userEvent.selectOptions(lang.getByLabelText('Initialized engine'), 'word-garden — core required')
    const coreSelect = lang.getByLabelText('Reserved core slug (required for core-level engines)')
    expect(coreSelect).toBeEnabled()
    await userEvent.selectOptions(lang.getByLabelText('Language'), 'hi')
    await userEvent.upload(lang.getByLabelText('ZIP file'), zip())
    await userEvent.upload(lang.getByLabelText('App icon (PNG)'), png())
    await userEvent.click(lang.getByRole('button', { name: 'Upload language pack' }))
    expect(await screen.findByText('Engine "word-garden" requires a core slug')).toBeInTheDocument()
  })
})

describe('language pack upload: the app icon is required (spec 019)', () => {
  it('says the app icon is required and why', async () => {
    render()
    const lang = await card(LANG_CARD)
    expect(lang.getByText(LANG_CARD)).toBeInTheDocument()
    expect(lang.getByLabelText('App icon (PNG)')).toHaveAccessibleDescription(ICON_HINT)
    expect(lang.queryByLabelText('App icon PNG (optional)')).toBeNull()
    expect(lang.queryByText(/App icon.*optional/)).toBeNull()
  })

  it('asks for an app icon before uploading a language pack, and sends nothing', async () => {
    const { uploadLanguagePack } = renderWithLangUpload()
    const lang = await fillLanguagePack()
    await userEvent.click(lang.getByRole('button', { name: 'Upload language pack' }))
    expect(await screen.findByText('Choose an app icon (PNG). Every new version needs one.')).toBeInTheDocument()
    expect(uploadLanguagePack).not.toHaveBeenCalled()
  })

  it('refuses an app icon over 2 MB before uploading, and sends nothing', async () => {
    const { uploadLanguagePack } = renderWithLangUpload()
    const lang = await fillLanguagePack()
    await userEvent.upload(lang.getByLabelText('App icon (PNG)'), png(TWO_MB + 1))
    await userEvent.click(lang.getByRole('button', { name: 'Upload language pack' }))
    expect(await screen.findByText('The app icon must be 2 MB or smaller.')).toBeInTheDocument()
    expect(uploadLanguagePack).not.toHaveBeenCalled()
  })

  it('accepts an app icon of exactly 2 MB', async () => {
    const { uploadLanguagePack } = renderWithLangUpload()
    const lang = await fillLanguagePack()
    await userEvent.upload(lang.getByLabelText('App icon (PNG)'), png(TWO_MB))
    await userEvent.click(lang.getByRole('button', { name: 'Upload language pack' }))
    expect(await screen.findByText(/^Language pack uploaded \(v\d+\)\. /)).toBeInTheDocument()
    expect(uploadLanguagePack).toHaveBeenCalledTimes(1)
  })

  it("names the language from the languages list when the upload's answer has no name for it (Git Issue 148, review)", async () => {
    const answer: InventoryItem = {
      id: 'item-new',
      kind: 'lang',
      engineSlug: 'feed-the-monster',
      engineTitle: 'Feed The Monster',
      engineHasCoreLevel: false,
      bookSlug: null,
      bookTitle: null,
      langCode: 'zu',
      languageDisplayName: null,
      version: 4,
      size: 3000,
      hasIcon: true,
      versionNotes: '',
      createdAt: '2026-12-22T00:00:00.000Z',
      pinnedBy: [],
    }
    renderWithLangUpload(() => Promise.resolve(answer))
    const lang = await fillLanguagePack()
    await userEvent.upload(lang.getByLabelText('App icon (PNG)'), png())
    await userEvent.click(lang.getByRole('button', { name: 'Upload language pack' }))
    expect(
      await screen.findByText("Language pack uploaded (v4). Publish doesn't ship it until Zulu's manifest pins it: move the pin to it, or add the game, on Manifests."),
    ).toBeInTheDocument()
  })

  it("shows the server's message when it refuses the icon", async () => {
    renderWithLangUpload(() => Promise.reject(new ApiError('The icon is not a PNG image (request r-1)', 400)))
    const lang = await fillLanguagePack()
    await userEvent.upload(lang.getByLabelText('App icon (PNG)'), png())
    await userEvent.click(lang.getByRole('button', { name: 'Upload language pack' }))
    expect(await screen.findByText(/The icon is not a PNG image/)).toBeInTheDocument()
    // Files kept after a refused upload: the editor can fix the cause and press again without picking them again.
    expect(lang.getByLabelText<HTMLInputElement>('ZIP file').files?.[0]?.name).toBe('pack.zip')
    expect(lang.getByLabelText<HTMLInputElement>('App icon (PNG)').files?.[0]?.name).toBe('icon.png')
  })
})

describe('upload forms: one upload at a time per card (T040)', () => {
  it('ignores presses while an upload is in flight, keeping focus on the button', async () => {
    const { api, controls } = createMockApi({ signedInAs: 'user' })
    let finish: () => void = () => undefined
    const uploadEngine = jest.fn(
      (u: EngineUpload) =>
        new Promise<PackageUploadResult>((resolve, reject) => {
          finish = () => void api.uploads.uploadEngine(u).then(resolve, reject)
        }),
    )
    renderRoute(<UploadPage />, {
      path: '/upload',
      role: 'user',
      api: { ...api, uploads: { ...api.uploads, uploadEngine } },
      controls,
    })
    const engine = await card('Upload engine game ZIP')
    await userEvent.selectOptions(engine.getByLabelText('Reserved engine slug'), 'feed-the-monster')
    await userEvent.upload(engine.getByLabelText('ZIP file'), zip())
    const button = engine.getByRole('button', { name: 'Upload engine' })
    await userEvent.click(button)
    await userEvent.click(button)
    await userEvent.keyboard('{Enter}')
    expect(uploadEngine).toHaveBeenCalledTimes(1)
    expect(button).toHaveAttribute('aria-disabled', 'true')
    expect(button).toHaveFocus()
    // Visibly busy (spec 005, US5): a spinner in the button, whose name stays, and a polite "Uploading…" status.
    expect(button.querySelector('[role="progressbar"]')).not.toBeNull()
    expect(button).toHaveAccessibleName('Upload engine')
    expect(engine.getByRole('status')).toHaveTextContent('Uploading…')
    act(() => finish())
    expect(await screen.findByText(/^Engine uploaded \(v\d+\)\. /)).toBeInTheDocument()
    expect(button).not.toHaveAttribute('aria-disabled')
    expect(button.querySelector('[role="progressbar"]')).toBeNull()
    expect(engine.getByRole('status')).toHaveTextContent('')
  })
})

describe("upload forms: the ZIP's requirements file (CLT-129)", () => {
  it('keeps a note with the version an engine ZIP requirements file was saved as, linking to the versions', async () => {
    const { api, controls } = createMockApi({ signedInAs: 'user' })
    const uploadEngine = jest.fn(
      async (u: EngineUpload): Promise<PackageUploadResult> => ({
        ...(await api.uploads.uploadEngine(u)),
        requirements: { outcome: 'saved', revision: 3 },
      }),
    )
    renderRoute(<UploadPage />, { path: '/upload', role: 'user', api: { ...api, uploads: { ...api.uploads, uploadEngine } }, controls })
    const engine = await card('Upload engine game ZIP')
    await userEvent.selectOptions(engine.getByLabelText('Reserved engine slug'), 'feed-the-monster')
    await userEvent.upload(engine.getByLabelText('ZIP file'), zip())
    await userEvent.click(engine.getByRole('button', { name: 'Upload engine' }))
    expect(await engine.findByText(/saved as version 3 of the requirements list/)).toBeInTheDocument()
    expect(engine.getByRole('link', { name: 'Requirement versions' })).toHaveAttribute('href', '/inventory/requirements/feed-the-monster/versions')
  })

  it('says why a book ZIP requirements file was not used', async () => {
    const { api, controls } = createMockApi({ signedInAs: 'user' })
    const uploadCore = jest.fn(
      async (u: CoreUpload): Promise<PackageUploadResult> => ({
        ...(await api.uploads.uploadCore(u)),
        requirements: { outcome: 'invalid', message: 'rules.0.minCount: Too small' },
      }),
    )
    renderRoute(<UploadPage />, { path: '/upload', role: 'user', api: { ...api, uploads: { ...api.uploads, uploadCore } }, controls })
    const core = await card('Upload core content ZIP')
    await userEvent.selectOptions(core.getByLabelText('Initialized core-level engine'), 'story-reader')
    await userEvent.selectOptions(core.getByLabelText('Reserved core slug'), 'moon-song')
    await userEvent.upload(core.getByLabelText('ZIP file'), zip())
    await userEvent.click(core.getByRole('button', { name: 'Upload core content' }))
    expect(await core.findByRole('alert')).toHaveTextContent('was not used: rules.0.minCount: Too small')
    expect(core.queryByRole('link', { name: 'Requirement versions' })).toBeNull()
  })

  it('shows no note when the ZIP has no requirements file', async () => {
    render()
    const engine = await card('Upload engine game ZIP')
    await userEvent.selectOptions(engine.getByLabelText('Reserved engine slug'), 'feed-the-monster')
    await userEvent.upload(engine.getByLabelText('ZIP file'), zip())
    await userEvent.click(engine.getByRole('button', { name: 'Upload engine' }))
    expect(await screen.findByText(/^Engine uploaded \(v\d+\)\. /)).toBeInTheDocument()
    expect(engine.queryByText(/asset-requirements.json/)).toBeNull()
  })
})

describe("upload forms: the engine ZIP's schema file (Git Issue 119)", () => {
  it('keeps a note that the schema was proposed, without the builder link for a non-admin, until the next upload', async () => {
    const { api, controls } = createMockApi({ signedInAs: 'user' })
    const uploadEngine = jest.fn(
      async (u: EngineUpload): Promise<PackageUploadResult> => ({
        ...(await api.uploads.uploadEngine(u)),
        schema: { outcome: 'proposed', appId: 'ftm' },
      }),
    )
    renderRoute(<UploadPage />, { path: '/upload', role: 'user', api: { ...api, uploads: { ...api.uploads, uploadEngine } }, controls })
    const engine = await card('Upload engine game ZIP')
    await userEvent.selectOptions(engine.getByLabelText('Reserved engine slug'), 'feed-the-monster')
    await userEvent.upload(engine.getByLabelText('ZIP file'), zip())
    await userEvent.click(engine.getByRole('button', { name: 'Upload engine' }))
    expect(await engine.findByText(/kept as a proposed schema for its app/)).toBeInTheDocument()
    // Only an admin can open the builder, so only an admin gets the link.
    expect(engine.queryByRole('link', { name: 'Open the proposal' })).toBeNull()
  })

  it('says why a schema file was not used', async () => {
    const { api, controls } = createMockApi({ signedInAs: 'user' })
    const uploadEngine = jest.fn(
      async (u: EngineUpload): Promise<PackageUploadResult> => ({
        ...(await api.uploads.uploadEngine(u)),
        schema: { outcome: 'invalid', message: 'content-schema.json: is not JSON' },
      }),
    )
    renderRoute(<UploadPage />, { path: '/upload', role: 'user', api: { ...api, uploads: { ...api.uploads, uploadEngine } }, controls })
    const engine = await card('Upload engine game ZIP')
    await userEvent.selectOptions(engine.getByLabelText('Reserved engine slug'), 'feed-the-monster')
    await userEvent.upload(engine.getByLabelText('ZIP file'), zip())
    await userEvent.click(engine.getByRole('button', { name: 'Upload engine' }))
    expect(await engine.findByRole('alert')).toHaveTextContent('content-schema.json was not used: content-schema.json: is not JSON')
  })
})

