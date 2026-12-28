import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'jest-axe'

import { renderApp } from '@/app/test/renderApp'
import { ApiError, type Role } from '@/shared/api'
import { createMockApi } from '@/shared/api/mock/createMockApi'
import ftmEnglishStarter from '@/shared/api/mock/fixtures/ftm-english-starter.json'
import { APP_SEED_IDS, seedWithoutFtmDrafts } from '@/shared/api/mock/seed'
import { PREVIEW_SEED_IDS } from '@/shared/api/mock/seedApps'
import { renderRoute } from '@/test/render'

import { ContentFormPage } from './ContentFormPage'

const FTM = APP_SEED_IDS.ftm
const STARTER = APP_SEED_IDS.ftmEnglishStarter
const NEW = `/apps/${FTM}/contents/new`
const EDIT = `/apps/${FTM}/contents/${STARTER}`

function render(url: string, role: Role = 'user', mock = createMockApi({ signedInAs: role })) {
  const path = url.startsWith(NEW) ? '/apps/:id/contents/new' : '/apps/:id/contents/:contentId'
  return renderRoute(<ContentFormPage />, { path, url, role, api: mock.api, controls: mock.controls })
}
/**
 * The Form tab, once the lazy editor has loaded. The first load compiles react-jsonschema-form and Ajv for Jest, which
 * can take longer than Testing Library's default wait on a busy or instrumented (coverage) run.
 */
const ready = () => screen.findByRole('textbox', { name: 'Game title' }, { timeout: 12_000 })
const openJson = async () => {
  await userEvent.click(screen.getByRole('tab', { name: 'JSON' }))
  return screen.getByLabelText('Document (JSON)')
}
/** Replaces the JSON text at once (typing 2 MB key by key is not what the test is about). */
const setJson = (text: string) => fireEvent.change(screen.getByLabelText('Document (JSON)'), { target: { value: text } })
const location = () => screen.findByRole('status', { name: 'Current location' })
const levels = () => within(screen.getByRole('region', { name: 'Levels' }))

describe('ContentFormPage (spec 008, US4)', () => {
  afterEach(() => jest.restoreAllMocks())

  it('fills an edited content: name, language, the Form tab and the JSON tab (scenarios 7, 15)', async () => {
    render(EDIT)
    expect(await ready()).toHaveValue(ftmEnglishStarter.title)
    expect(screen.getByRole('heading', { name: 'Content "English – starter levels"' })).toBeInTheDocument()
    expect(screen.getByLabelText('Name')).toHaveValue('English – starter levels')
    expect(screen.getByRole('combobox', { name: 'Content language' })).toHaveValue('en')
    expect(screen.getByRole('tab', { name: 'Form' })).toHaveAttribute('aria-selected', 'true')
    expect(levels().getAllByRole('button', { name: /^Open Level \d$/ })).toHaveLength(3)
    // The same document, indented (the form may order the keys as the schema does).
    const text = (await openJson()).textContent ?? ''
    expect(text.startsWith('{\n  "')).toBe(true)
    expect(JSON.parse(text)).toEqual(ftmEnglishStarter)
    expect(screen.getByRole('button', { name: 'Load from file' })).toBeInTheDocument()
  })

  it('does not offer retired languages in the content language select, but keeps the content\'s own (spec 017)', async () => {
    render(`${NEW}?lang=sw`)
    await ready()
    const select = screen.getByRole('combobox', { name: 'Content language' })
    expect(within(select).queryByRole('option', { name: /Bengali/ })).toBeNull()
    expect(within(select).getByRole('option', { name: /Zulu/ })).toBeInTheDocument()
  })

  it('still opens the editor when the language names cannot be loaded, showing the code instead (spec 017)', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    const original = mock.api.languages.list.bind(mock.api.languages)
    jest.spyOn(mock.api.languages, 'list').mockImplementation((query) => (query ? original(query) : Promise.reject(new Error('Names down'))))
    render(`${NEW}?lang=bn`, 'user', mock)
    await ready()
    const select = screen.getByRole('combobox', { name: 'Content language' })
    expect(select).toHaveValue('bn')
    expect(within(select).getByRole('option', { name: 'bn' })).toBeInTheDocument()
  })

  it('keeps a retired language as the value when the address names it (spec 017, D7)', async () => {
    render(`${NEW}?lang=bn`)
    await ready()
    const select = screen.getByRole('combobox', { name: 'Content language' })
    expect(select).toHaveValue('bn')
    expect(within(select).getByRole('option', { name: 'Bengali (bn)' })).toBeInTheDocument()
  })

  it('starts a new content from the schema’s defaults, in the filter’s language (scenario 18)', async () => {
    render(`${NEW}?lang=sw`)
    expect(await ready()).toHaveValue('')
    expect(screen.getByRole('heading', { name: 'New content' })).toBeInTheDocument()
    expect(screen.getByRole('combobox', { name: 'Content language' })).toHaveValue('sw')
    expect(screen.getByRole('checkbox', { name: 'Right-to-left script' })).not.toBeChecked()
    const json = JSON.parse((await openJson()).textContent ?? '') as Record<string, unknown>
    expect(json).toMatchObject({ RightToLeft: false, Levels: [{ LevelMeta: { PromptType: 'Visible', LevelType: 'LetterOnly' } }] })
  })

  it('carries changes between the tabs, and keeps invalid JSON on the JSON tab (scenario 17)', async () => {
    render(EDIT)
    const title = await ready()
    await userEvent.clear(title)
    await userEvent.type(title, 'Nourris le monstre')
    expect(JSON.parse((await openJson()).textContent ?? '')).toMatchObject({ title: 'Nourris le monstre' })
    setJson(JSON.stringify({ ...ftmEnglishStarter, title: 'From JSON' }))
    await userEvent.click(screen.getByRole('tab', { name: 'Form' }))
    expect(await ready()).toHaveValue('From JSON')
    await openJson()
    setJson('{')
    await userEvent.click(screen.getByRole('tab', { name: 'Form' }))
    expect(screen.getByRole('tab', { name: 'JSON' })).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByLabelText('Document (JSON)')).toHaveAccessibleDescription(/^The document isn't valid JSON: /)
  })

  it.each([
    ['pasted', (text: string) => Promise.resolve(setJson(text))],
    [
      'loaded from a file',
      (text: string) =>
        userEvent.upload(screen.getByLabelText('Choose a JSON file'), new File([text], 'ftm.json', { type: 'application/json' })),
    ],
  ])('takes a ~1.7 MB document %s into the JSON tab, shows it in the Form and saves it (SC-004)', async (_, put) => {
    const levels600 = Array.from({ length: 600 }, (__, i) => ftmEnglishStarter.Levels[i % 3]).flatMap((l) => (l ? [l] : []))
    const text = JSON.stringify({ ...ftmEnglishStarter, Levels: levels600 }, null, 2)
    expect(text.length).toBeGreaterThan(1_500_000)
    const mock = createMockApi({ signedInAs: 'user' })
    render(EDIT, 'user', mock)
    await ready()
    await openJson()
    await put(text)
    expect((screen.getByLabelText('Document (JSON)') as HTMLTextAreaElement).value).toHaveLength(text.length)
    await userEvent.click(screen.getByRole('tab', { name: 'Form' }))
    expect(await levels().findAllByRole('button', { name: /^Open Level \d+$/ })).toHaveLength(600)
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(await screen.findByText('Content saved')).toBeInTheDocument()
    expect(mock.controls.db.appContents[0]?.data).toMatchObject({ Levels: { length: 600 } })
  }, 60_000)

  it('loads a file’s text into the JSON tab without sending anything (scenario 8)', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    const update = jest.spyOn(mock.api.appContents, 'update')
    render(EDIT, 'user', mock)
    await ready()
    await openJson()
    await userEvent.upload(screen.getByLabelText('Choose a JSON file'), new File(['{"title":"From file"}'], 'doc.json', { type: 'application/json' }))
    expect(screen.getByLabelText('Document (JSON)')).toHaveValue('{"title":"From file"}')
    expect(update).not.toHaveBeenCalled()
  })

  it.each([
    ['an empty name', () => userEvent.clear(screen.getByLabelText('Name')), 'Name', 'Name is required.'],
    ['no language', () => userEvent.selectOptions(screen.getByRole('combobox', { name: 'Content language' }), ''), 'Content language', 'Choose a language.'],
    [
      'text that isn’t JSON',
      async () => {
        await openJson()
        setJson('{')
      },
      'Document (JSON)',
      /^The document isn't valid JSON: /,
    ],
  ])('names %s and sends nothing (scenario 9)', async (_, act, field, problem) => {
    const mock = createMockApi({ signedInAs: 'user' })
    const update = jest.spyOn(mock.api.appContents, 'update')
    render(EDIT, 'user', mock)
    await ready()
    await act()
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(screen.getByLabelText(field)).toHaveAccessibleDescription(problem)
    expect(update).not.toHaveBeenCalled()
  })

  it('checks the document in the browser: nothing is sent, problems listed and on their fields (scenario 19)', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    const create = jest.spyOn(mock.api.appContents, 'create')
    render(`${NEW}?lang=en`, 'user', mock)
    await ready()
    await userEvent.type(screen.getByLabelText('Name'), 'Defaults only')
    await userEvent.click(screen.getByRole('button', { name: 'Create content' }))
    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent(/^The document has \d+ problems for schema 2\.1\.0 \(revision 1, active\)\. Nothing was sent\./)
    expect(within(alert).getByText("(document): must have required property 'title'")).toBeInTheDocument()
    expect(create).not.toHaveBeenCalled()
    // On the field, too (the list says "(document): …"); and counted on the closed level.
    expect(screen.getByText("must have required property 'title'")).toHaveAttribute('id', 'root_title__error-0')
    expect(levels().getByText(/^\d+ problems?$/)).toBeInTheDocument()
  })

  it('checks a document typed on the JSON tab as well (scenario 19)', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    const update = jest.spyOn(mock.api.appContents, 'update')
    render(EDIT, 'user', mock)
    await ready()
    await openJson()
    setJson('{}')
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(/^The document has \d+ problems/)
    expect(update).not.toHaveBeenCalled()
  })

  it('creates a content and opens the app’s page (scenario 10)', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    render(`${NEW}?lang=sw`, 'user', mock)
    await ready()
    await userEvent.type(screen.getByLabelText('Name'), 'Swahili starter')
    await openJson()
    setJson(JSON.stringify(ftmEnglishStarter))
    await userEvent.click(screen.getByRole('button', { name: 'Create content' }))
    expect(await location()).toHaveTextContent(`/apps/${FTM}`)
    expect(mock.controls.db.appContents.find((c) => c.name === 'Swahili starter')).toMatchObject({ langCode: 'sw', data: ftmEnglishStarter })
  })

  it('explains that an app without a schema takes no content until it has a first version (422 SCHEMA_REVISION_UNKNOWN, contract v5.1)', async () => {
    const mock = createMockApi({ signedInAs: 'admin' })
    const blank = await mock.api.apps.create({ name: 'Blank', url: 'https://blank.example.org/' })
    renderRoute(<ContentFormPage />, { path: '/apps/:id/contents/new', url: `/apps/${blank.id}/contents/new?lang=en`, role: 'admin', api: mock.api, controls: mock.controls })
    await userEvent.type(await screen.findByLabelText('Name'), 'First')
    await screen.findByRole('tab', { name: 'JSON' }, { timeout: 12_000 })
    await openJson()
    setJson('{}')
    await userEvent.click(screen.getByRole('button', { name: 'Create content' }))
    expect(await screen.findByText('This app has no schema yet: an admin has to build or import its first version before contents can be saved.')).toBeInTheDocument()
    expect(mock.controls.db.appContents.some((c) => c.name === 'First')).toBe(false)
  })

  it('saves an existing content edited in the Form tab, and confirms (scenario 10)', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    const update = jest.spyOn(mock.api.appContents, 'update')
    render(EDIT, 'user', mock)
    const title = await ready()
    await userEvent.clear(screen.getByLabelText('Name'))
    await userEvent.type(screen.getByLabelText('Name'), 'Renamed')
    await userEvent.clear(title)
    await userEvent.type(title, 'Feed me')
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(await screen.findByText('Content saved')).toBeInTheDocument()
    // Spec 013: a new version for the shown revision, based on the shown version; the unchanged language is not sent.
    expect(update).toHaveBeenCalledWith(FTM, STARTER, {
      name: 'Renamed',
      data: { ...ftmEnglishStarter, title: 'Feed me' },
      schemaRevision: 1,
      basedOnVersionId: APP_SEED_IDS.ftmEnglishStarterVersion1,
    })
    expect(screen.getByRole('heading', { name: 'Content "Renamed"' })).toBeInTheDocument()
  })

  it('lists the server’s 422 problems and shows them on their fields (scenario 11)', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    jest.spyOn(mock.api.appContents, 'update').mockRejectedValueOnce(
      new ApiError('Content does not match the app schema (2 problems)', 422, {
        issues: [
          { path: '/title', message: 'must not be "Feed The Monster"' },
          { path: '/Levels/1/LevelMeta/LevelNumber', message: 'must be 1' },
          { path: '/Levels/9', message: 'must be object' },
        ],
      }),
    )
    render(EDIT, 'user', mock)
    await ready()
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('Content does not match the app schema (2 problems)')
    expect(within(alert).getAllByRole('listitem').map((li) => li.textContent)).toEqual([
      '/title: must not be "Feed The Monster"',
      '/Levels/1/LevelMeta/LevelNumber: must be 1',
      '/Levels/9: must be object',
    ])
    expect(screen.getByText('must not be "Feed The Monster"')).toHaveAttribute('id', 'root_title__error-0')
    expect(levels().getByText('1 problem')).toBeInTheDocument()
    await userEvent.click(levels().getByRole('button', { name: 'Open Level 2' }))
    expect(levels().getByText('must be 1')).toBeInTheDocument()
  })

  it('says when the document is too large for the server (413)', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    jest.spyOn(mock.api.appContents, 'update').mockRejectedValueOnce(new ApiError('HTTP 413', 413))
    render(EDIT, 'user', mock)
    await ready()
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(await screen.findByText('The document is too large to save: the server accepts at most 5 MB.')).toBeInTheDocument()
  })

  it.each([
    ['edited JSON text', () => setJson(JSON.stringify({ ...ftmEnglishStarter, title: 'Replaced' }))],
    [
      'a loaded file',
      () =>
        userEvent.upload(
          screen.getByLabelText('Choose a JSON file'),
          new File([JSON.stringify({ ...ftmEnglishStarter, title: 'Replaced' })], 'doc.json', { type: 'application/json' }),
        ),
    ],
  ])('clears the problems shown on fields once %s replaces the document (edge case)', async (_, replace) => {
    const mock = createMockApi({ signedInAs: 'user' })
    jest.spyOn(mock.api.appContents, 'update').mockRejectedValueOnce(
      new ApiError('Content does not match the app schema 2.0.0 (1 problem)', 422, {
        issues: [{ path: '/title', message: 'must not be "Feed The Monster"' }],
      }),
    )
    render(EDIT, 'user', mock)
    await ready()
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(await screen.findByText('must not be "Feed The Monster"')).toHaveAttribute('id', 'root_title__error-0')
    // Switching tabs without changing anything keeps them.
    await openJson()
    await userEvent.click(screen.getByRole('tab', { name: 'Form' }))
    expect(await ready()).toBeInTheDocument()
    expect(screen.getByText('must not be "Feed The Monster"')).toHaveAttribute('id', 'root_title__error-0')
    await openJson()
    await replace()
    await userEvent.click(screen.getByRole('tab', { name: 'Form' }))
    expect(await ready()).toHaveValue('Replaced')
    expect(document.getElementById('root_title__error-0')).toBeNull()
    // The list stays until the next save.
    expect(screen.getByRole('alert')).toHaveTextContent('/title: must not be "Feed The Monster"')
  })

  it('shows the browser check’s problems on fields after saving from the JSON tab (T030)', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    const update = jest.spyOn(mock.api.appContents, 'update')
    render(EDIT, 'user', mock)
    await ready()
    await openJson()
    setJson(JSON.stringify({ ...ftmEnglishStarter, title: '' }))
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('/title: must NOT have fewer than 1 characters')
    expect(update).not.toHaveBeenCalled()
    await userEvent.click(screen.getByRole('tab', { name: 'Form' }))
    expect(await ready()).toHaveValue('')
    expect(screen.getByText('must NOT have fewer than 1 characters')).toHaveAttribute('id', 'root_title__error-0')
  })

  it.each([
    ['edited JSON text', () => Promise.resolve(setJson(JSON.stringify({ ...ftmEnglishStarter, title: 'Server says no' })))],
    [
      'a loaded file',
      () =>
        userEvent.upload(
          screen.getByLabelText('Choose a JSON file'),
          new File([JSON.stringify({ ...ftmEnglishStarter, title: 'Server says no' })], 'doc.json', { type: 'application/json' }),
        ),
    ],
  ])('shows a server 422 on fields after saving %s from the JSON tab (T030)', async (_, replace) => {
    const mock = createMockApi({ signedInAs: 'user' })
    jest.spyOn(mock.api.appContents, 'update').mockRejectedValueOnce(
      new ApiError('Content does not match the app schema 2.0.0 (1 problem)', 422, {
        issues: [{ path: '/title', message: 'must not be "Server says no"' }],
      }),
    )
    render(EDIT, 'user', mock)
    await ready()
    await openJson()
    await replace()
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('/title: must not be "Server says no"')
    await userEvent.click(screen.getByRole('tab', { name: 'Form' }))
    expect(await ready()).toHaveValue('Server says no')
    expect(screen.getByText('must not be "Server says no"')).toHaveAttribute('id', 'root_title__error-0')
  })

  it('shows other refusals’ messages, e.g. a duplicate name (scenario 11)', async () => {
    render(`${NEW}?lang=en`)
    await ready()
    await userEvent.type(screen.getByLabelText('Name'), 'English – starter levels')
    await openJson()
    setJson(JSON.stringify(ftmEnglishStarter))
    await userEvent.click(screen.getByRole('button', { name: 'Create content' }))
    expect(await screen.findByText('A content named "English – starter levels" already exists in "en"')).toBeInTheDocument()
  })

  it('sends unchecked, saying so, when the schema can’t be compiled in the browser (edge case)', async () => {
    // Without the seeded AI draft, whose note would be a second note on the page.
    const mock = createMockApi({ signedInAs: 'admin', seed: seedWithoutFtmDrafts() })
    // A schema the browser can't compile (spec 013: an app's schema only changes on activation, so it is set directly).
    const app = mock.controls.db.apps.find((a) => a.id === FTM)
    if (app) app.schema = { 'x-schema-version': '9', type: 'object', unknownKeyword: true }
    const update = jest.spyOn(mock.api.appContents, 'update')
    render(EDIT, 'user', mock)
    expect(await screen.findByLabelText('Document (JSON)')).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'Form' })).toBeDisabled()
    expect(screen.getByRole('note')).toHaveTextContent(/^The app's schema can't be checked in the browser: /)
    setJson(JSON.stringify({ ...ftmEnglishStarter, title: 'Unchecked' }))
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(await screen.findByText('Content saved')).toBeInTheDocument()
    expect(update).toHaveBeenCalledWith(FTM, STARTER, expect.objectContaining({ data: { ...ftmEnglishStarter, title: 'Unchecked' } }))
  })

  it('deletes after confirming and opens the app’s page; cancelling keeps it', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    render(EDIT, 'user', mock)
    await ready()
    await userEvent.click(screen.getByRole('button', { name: 'Delete' }))
    await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Cancel' }))
    expect(mock.controls.db.appContents.filter((c) => c.appId === FTM)).toHaveLength(1)
    await userEvent.click(screen.getByRole('button', { name: 'Delete' }))
    await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Delete' }))
    expect(await location()).toHaveTextContent(`/apps/${FTM}`)
    expect(mock.controls.db.appContents.filter((c) => c.appId === FTM)).toHaveLength(0)
  })

  it('ignores a second press while saving', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    let finish: () => void = () => undefined
    const update = jest.spyOn(mock.api.appContents, 'update').mockImplementation(
      () =>
        new Promise((_, reject) => {
          finish = () => reject(new ApiError('Stopped', 500))
        }),
    )
    render(EDIT, 'user', mock)
    await ready()
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(screen.getByText('Saving…')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(update).toHaveBeenCalledTimes(1)
    finish()
    expect(await screen.findByText('Stopped')).toBeInTheDocument()
  })

  it('is read-only for contributors (scenarios 13, 21)', async () => {
    render(EDIT, 'contributor')
    expect(await ready()).toBeDisabled()
    expect(screen.getByLabelText('Name')).toBeDisabled()
    expect(screen.getByRole('combobox', { name: 'Content language' })).toBeDisabled()
    expect(screen.queryByRole('button', { name: 'Add level' })).not.toBeInTheDocument()
    expect(await openJson()).toHaveAttribute('readonly')
    for (const name of ['Save', 'Delete', 'Load from file']) {
      expect(screen.queryByRole('button', { name })).not.toBeInTheDocument()
    }
  })

  it('says when the content doesn’t exist, linking back to the app (scenario 14)', async () => {
    render(`/apps/${FTM}/contents/nope`)
    expect(await screen.findByRole('heading', { name: 'Content not found' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Back to Feed The Monster' })).toHaveAttribute('href', `/apps/${FTM}`)
  })

  it('says when the app doesn’t exist', async () => {
    render('/apps/nope/contents/c1')
    expect(await screen.findByRole('heading', { name: 'App not found' })).toBeInTheDocument()
  })

  it('treats the API’s 400 for a malformed content id as not found (HTTP mode)', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    jest.spyOn(mock.api.appContents, 'get').mockRejectedValue(new ApiError('Invalid request: contentId: Invalid uuid', 400))
    render(`/apps/${FTM}/contents/not-a-uuid`, 'user', mock)
    expect(await screen.findByRole('heading', { name: 'Content not found' })).toBeInTheDocument()
  })

  it('shows a load failure with a retry', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    jest.spyOn(mock.api.appContents, 'get').mockRejectedValueOnce(new ApiError('Database unavailable', 500))
    render(EDIT, 'user', mock)
    expect(await screen.findByText("Couldn't load the content: Database unavailable")).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await ready()).toBeInTheDocument()
  })

  it('says "Trying again…" while the retry loads, and sends one retry however often it is pressed', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    const get = mock.api.appContents.get.bind(mock.api.appContents)
    let finish: () => void = () => undefined
    const spy = jest
      .spyOn(mock.api.appContents, 'get')
      .mockRejectedValueOnce(new ApiError('Database unavailable', 500))
      .mockImplementationOnce((...args: Parameters<typeof get>) => new Promise((resolve) => (finish = () => resolve(get(...args)))))
    render(EDIT, 'user', mock)
    expect(await screen.findByText("Couldn't load the content: Database unavailable")).toBeInTheDocument()
    const button = screen.getByRole('button', { name: 'Try again' })
    await userEvent.click(button)
    expect(button).toHaveTextContent('Trying again…')
    await userEvent.click(button)
    expect(spy).toHaveBeenCalledTimes(2)
    finish()
    expect(await ready()).toBeInTheDocument()
  })

  it('shows contributors not authorized on /apps/:id/contents/new (scenario 13)', async () => {
    renderApp({ url: NEW, signedInAs: 'contributor' })
    expect(await screen.findByRole('heading', { name: 'Not authorized' })).toBeInTheDocument()
  })

  it('has no axe violations, on either tab', async () => {
    const { container } = render(EDIT)
    await ready()
    expect(await axe(container)).toHaveNoViolations()
    await openJson()
    expect(await axe(container)).toHaveNoViolations()
  })
})

describe('ContentFormPage: CMS pickers (spec 009, US1)', () => {
  afterEach(() => jest.restoreAllMocks())

  it('re-checks the pickers against a newly chosen language, keeps the values, and saves despite "Not in CMS" (scenarios 4, 6)', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    const graphemes = jest.spyOn(mock.api.graphemes, 'list')
    render(EDIT, 'user', mock)
    await ready()
    await userEvent.click(levels().getByRole('button', { name: 'Open Level 1' }))
    await userEvent.click(levels().getByRole('button', { name: 'Open Puzzle 1' }))
    const prompt = levels().getByRole('combobox', { name: 'Prompt text' })
    expect(prompt).toHaveValue('a')
    // English has the grapheme "a"; the seeded recording is a legacy address, not one of the CMS's recordings.
    expect(await levels().findByRole('combobox', { name: 'Prompt recording' })).toHaveAccessibleDescription(/Not in CMS/)
    expect(prompt).not.toHaveAccessibleDescription(/Not in CMS/)
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Content language' }), 'sw')
    expect(await levels().findAllByText('Not in CMS')).toHaveLength(2)
    expect(levels().getByRole('combobox', { name: 'Prompt text' })).toHaveValue('a')
    expect(graphemes.mock.calls.map(([lang]) => lang)).toEqual(['en', 'sw'])
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(await screen.findByText('Content saved')).toBeInTheDocument()
    expect(mock.controls.db.appContents.find((c) => c.id === STARTER)?.langCode).toBe('sw')
  })

  it('shows contributors plain read-only values and loads nothing from the CMS (scenario 17)', async () => {
    const mock = createMockApi({ signedInAs: 'contributor' })
    const graphemes = jest.spyOn(mock.api.graphemes, 'list')
    render(EDIT, 'contributor', mock)
    await ready()
    await userEvent.click(levels().getByRole('button', { name: 'Open Level 1' }))
    await userEvent.click(levels().getByRole('button', { name: 'Open Puzzle 1' }))
    expect(levels().getByRole('textbox', { name: 'Prompt text' })).toBeDisabled()
    expect(levels().queryByRole('combobox', { name: 'Prompt recording' })).not.toBeInTheDocument()
    expect(levels().queryByText('Not in CMS')).not.toBeInTheDocument()
    expect(graphemes).not.toHaveBeenCalled()
  })

  it('passes axe on the whole page with a picker’s list open, the list inside the page’s landmarks (FR-011, QA round 1)', async () => {
    renderApp({ url: EDIT, signedInAs: 'user' })
    await ready()
    await userEvent.click(levels().getByRole('button', { name: 'Open Level 1' }))
    await userEvent.click(levels().getByRole('button', { name: 'Open Puzzle 1' }))
    await userEvent.click(levels().getByRole('combobox', { name: 'Prompt text' }))
    await userEvent.keyboard('{ArrowDown}')
    await screen.findByRole('group', { name: 'Words' })
    expect(screen.getByRole('listbox').closest('main')).not.toBeNull()
    // jest-axe turns `region` off by default (components are usually checked alone); this is the whole page.
    expect(await axe(document.body, { rules: { region: { enabled: true } } })).toHaveNoViolations()
  })

  it('shows a server 422 problem on a picker field, which is marked invalid (scenario 9, QA round 1)', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    jest.spyOn(mock.api.appContents, 'update').mockRejectedValueOnce(
      new ApiError('Content does not match the app schema 2.1.0 (1 problem)', 422, {
        issues: [{ path: '/Levels/0/Puzzles/0/prompt/PromptText', message: 'must be a letter of the level' }],
      }),
    )
    render(EDIT, 'user', mock)
    await ready()
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('/Levels/0/Puzzles/0/prompt/PromptText: must be a letter of the level')
    expect(levels().getByText('1 problem')).toBeInTheDocument()
    await userEvent.click(levels().getByRole('button', { name: 'Open Level 1' }))
    await userEvent.click(levels().getByRole('button', { name: 'Open Puzzle 1' }))
    const prompt = levels().getByRole('combobox', { name: 'Prompt text' })
    expect(prompt).toHaveAttribute('aria-invalid', 'true')
    expect(prompt).toHaveAccessibleDescription(/must be a letter of the level/)
    expect(levels().getByText('must be a letter of the level')).toBeInTheDocument()
  })
})

describe('ContentFormPage: an AI client’s draft (Git Issue 120)', () => {
  const APP = PREVIEW_SEED_IDS.app
  const WAITING = `/apps/${APP}/contents/${PREVIEW_SEED_IDS.waiting}`
  afterEach(() => jest.restoreAllMocks())

  it('opens a pending draft read only from the note, with no Save and no schema switcher', async () => {
    render(WAITING)
    expect(await ready()).toHaveValue('Feed the Monster')
    await userEvent.click(screen.getByRole('button', { name: 'View the draft for 2.1.0 (revision 1)' }))
    const banner = await screen.findByRole('region', { name: 'Draft, not live' })
    const title = await ready()
    expect(title).toHaveValue('Feed the Monster (AI suggestion)')
    expect(title).toBeDisabled()
    expect(screen.getByLabelText('Name')).toBeDisabled()
    expect(screen.queryByRole('button', { name: 'Save' })).not.toBeInTheDocument()
    expect(screen.queryByRole('combobox', { name: 'Schema version shown' })).not.toBeInTheDocument()
    await userEvent.click(within(banner).getByRole('button', { name: 'Back to the live version' }))
    expect(await screen.findByRole('note', { name: 'Draft waiting for review' })).toBeInTheDocument()
  })

  it('shows the accepted draft as the live version, with no draft left', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    render(`${WAITING}?schemaRevision=1&draft=true`, 'user', mock)
    await userEvent.click(await screen.findByRole('button', { name: 'Accept draft' }))
    expect(await screen.findByText('Draft accepted: it is now the live version')).toBeInTheDocument()
    await screen.findByRole('button', { name: 'Save' })
    expect(await ready()).toHaveValue('Feed the Monster (AI suggestion)')
    expect(screen.queryByRole('note', { name: 'Draft waiting for review' })).not.toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'Draft, not live' })).not.toBeInTheDocument()
  })

  it('reloads the live version after a discard from the note’s page', async () => {
    render(WAITING)
    await screen.findByRole('note', { name: 'Draft waiting for review' })
    await userEvent.click(screen.getByRole('button', { name: 'View the draft for 2.1.0 (revision 1)' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Discard draft' }))
    await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Discard draft' }))
    expect(await screen.findByText('Draft discarded')).toBeInTheDocument()
    expect(await ready()).toHaveValue('Feed the Monster')
    expect(screen.queryByRole('note', { name: 'Draft waiting for review' })).not.toBeInTheDocument()
  })

  it('reviews a proposed document: accepted, it is a content; discarded, the app’s page opens', async () => {
    const PROPOSED = `/apps/${APP}/contents/${PREVIEW_SEED_IDS.proposed}?schemaRevision=1&draft=true`
    render(PROPOSED)
    const banner = await screen.findByRole('region', { name: 'Draft, not live' })
    expect(await ready()).toHaveValue('Feed the Monster (proposed by AI)')
    expect(screen.getByRole('button', { name: 'Delete' })).toBeInTheDocument()
    expect(within(banner).queryByRole('button', { name: 'Back to the live version' })).not.toBeInTheDocument()
    await userEvent.click(within(banner).getByRole('button', { name: 'Accept draft' }))
    // Now a content: its live version, editable, with no draft left.
    await screen.findByRole('button', { name: 'Save' })
    expect(screen.queryByRole('region', { name: 'Draft, not live' })).not.toBeInTheDocument()

    cleanup()
    render(PROPOSED)
    await userEvent.click(await screen.findByRole('button', { name: 'Discard draft' }))
    await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Discard draft' }))
    expect(await screen.findByText('Draft discarded')).toBeInTheDocument()
    await waitFor(async () => expect(await location()).toHaveTextContent(new RegExp(`^/apps/${APP}$`)))
  })

  it('reloads a proposed document’s address after a 409, showing the newer draft that replaced the one shown (second review)', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    render(`/apps/${APP}/contents/${PREVIEW_SEED_IDS.proposed}?schemaRevision=1&draft=true`, 'user', mock)
    expect(await ready()).toHaveValue('Feed the Monster (proposed by AI)')
    // Meanwhile the AI client wrote a newer draft of it, which supersedes the one shown.
    const shown = mock.controls.db.contentDrafts.find((d) => d.id === PREVIEW_SEED_IDS.proposedDraft)
    if (!shown) throw new Error('The seed changed')
    shown.status = 'superseded'
    mock.controls.db.contentDrafts.push({ ...shown, id: '80000000-0000-4000-8000-0000000009e1', status: 'pending', data: { ...shown.data, title: 'Newer idea' } })
    await userEvent.click(screen.getByRole('button', { name: 'Accept draft' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Reload' }))
    await waitFor(async () => expect(await ready()).toHaveValue('Newer idea'))
    expect(screen.getByRole('region', { name: 'Draft, not live' })).toBeInTheDocument()
  })

  it('moves focus to the content’s title after an accept or a discard, and back to "Discard draft" after Cancel (review)', async () => {
    render(`${WAITING}?schemaRevision=1&draft=true`)
    await userEvent.click(await screen.findByRole('button', { name: 'Discard draft' }))
    await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(screen.getByRole('button', { name: 'Discard draft' })).toHaveFocus())
    await userEvent.click(screen.getByRole('button', { name: 'Discard draft' }))
    await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Discard draft' }))
    await waitFor(() => expect(screen.getByText('Content "English – waiting for 3.0.0"')).toHaveFocus())

    cleanup()
    render(`${WAITING}?schemaRevision=1&draft=true`)
    await userEvent.click(await screen.findByRole('button', { name: 'Accept draft' }))
    await waitFor(() => expect(screen.getByText('Content "English – waiting for 3.0.0"')).toHaveFocus())
  })

  it('notes the sample data’s pending draft on Feed The Monster’s English starter (found in the browser)', async () => {
    render(EDIT)
    expect(await ready()).toHaveValue('Feed the Monster')
    const note = await screen.findByRole('note', { name: 'Draft waiting for review' })
    await userEvent.click(within(note).getByRole('button', { name: 'View the draft for 2.1.0 (revision 1)' }))
    await screen.findByRole('region', { name: 'Draft, not live' })
    await waitFor(async () => expect(await ready()).toHaveValue('Feed the Monster (AI suggestion)'))
  })

  it('passes axe on the whole page with a draft shown (second review)', async () => {
    renderApp({ url: `${WAITING}?schemaRevision=1&draft=true`, signedInAs: 'user' })
    await screen.findByRole('region', { name: 'Draft, not live' })
    await ready()
    // jest-axe turns `region` off by default (components are usually checked alone); this is the whole page.
    expect(await axe(document.body, { rules: { region: { enabled: true } } })).toHaveNoViolations()
  })

  it('says a draft address without a pending draft has no draft waiting', async () => {
    render(`/apps/${APP}/contents/${PREVIEW_SEED_IDS.moved}?schemaRevision=1&draft=true`)
    expect(await screen.findByText(`The content "${PREVIEW_SEED_IDS.moved}" has no draft waiting for review for revision 1.`)).toBeInTheDocument()
  })
})

describe('ContentFormPage: another language’s version (Git Issue 55)', () => {
  const APP = PREVIEW_SEED_IDS.app
  const MOVED = `/apps/${APP}/contents/${PREVIEW_SEED_IDS.moved}`
  const section = () => screen.queryByRole('region', { name: 'Another language’s version' })

  it('offers it to editors on a live version, and opens the created draft', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    render(`${MOVED}?schemaRevision=2`, 'user', mock)
    await ready()
    await userEvent.selectOptions(within(await screen.findByRole('region', { name: 'Another language’s version' })).getByLabelText('Target language'), 'hi')
    await userEvent.click(screen.getByRole('button', { name: 'Check the library' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Create draft' }))
    // The created proposed document's draft (`?draft=true`): the draft banner of Git Issue 120, read only.
    expect(await screen.findByRole('region', { name: 'Draft, not live' })).toHaveTextContent('Draft for 3.0.0 (revision 2)')
    // Browser check: the focus moves to the draft's title, as after an accept or a discard, not left on <body>.
    await waitFor(() => expect(screen.getByRole('heading', { name: /^Content "/ })).toHaveFocus())
    expect(mock.controls.db.contentDrafts.filter((d) => d.source === 'generated')).toHaveLength(1)
    expect(await screen.findByText('Language version created as a draft: "Hindi – ready for 3.0.0" in Hindi')).toBeInTheDocument()
    // The review: the pairings the draft was made from, for its reviewer.
    const pairings = screen.getByRole('region', { name: 'Pairings in this draft' })
    expect(within(pairings).getByText(/^Pairings to check \(\d+ pairings, 83 places\)$/)).toBeInTheDocument()
    expect(within(pairings).getAllByRole('listitem').length).toBeGreaterThan(0)
  })

  it('says the draft was created, and opens nothing, once the editor has left the page (Git Issue 170, review)', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    const { router } = render(`${MOVED}?schemaRevision=2`, 'user', mock)
    await ready()
    await userEvent.selectOptions(within(await screen.findByRole('region', { name: 'Another language’s version' })).getByLabelText('Target language'), 'hi')
    await userEvent.click(screen.getByRole('button', { name: 'Check the library' }))
    const create = await screen.findByRole('button', { name: 'Create draft' })
    const real = mock.api.appContents.createLanguageVersion
    let answer: () => void = () => undefined
    const held = new Promise<void>((resolve) => {
      answer = resolve
    })
    jest.spyOn(mock.api.appContents, 'createLanguageVersion').mockImplementationOnce(async (...args) => {
      await held
      return real(...args)
    })
    await userEvent.click(create)
    await act(() => router.navigate('/languages'))
    expect(await location()).toHaveTextContent('/languages')
    answer()
    expect(await screen.findByText('Language version created as a draft: "Hindi – ready for 3.0.0" in Hindi')).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/languages')
  })

  it('is not offered to contributors, on a draft, or on a new content', async () => {
    render(`${MOVED}?schemaRevision=2`, 'contributor')
    await ready()
    expect(section()).not.toBeInTheDocument()
    cleanup()
    render(`/apps/${APP}/contents/${PREVIEW_SEED_IDS.waiting}?schemaRevision=1&draft=true`)
    await screen.findByRole('region', { name: 'Draft, not live' })
    expect(section()).not.toBeInTheDocument()
    cleanup()
    render(NEW)
    await ready()
    expect(section()).not.toBeInTheDocument()
  })
})
