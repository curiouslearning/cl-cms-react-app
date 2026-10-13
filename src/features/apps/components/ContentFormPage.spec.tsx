import { fireEvent, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'jest-axe'

import { renderApp } from '@/app/test/renderApp'
import { ApiError, type Role } from '@/shared/api'
import { createMockApi } from '@/shared/api/mock/createMockApi'
import ftmEnglishStarter from '@/shared/api/mock/fixtures/ftm-english-starter.json'
import { APP_SEED_IDS } from '@/shared/api/mock/seed'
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
const ready = () => screen.findByLabelText('Document (JSON)')
/** Replaces the JSON text at once (typing 2 MB key by key is not what the test is about). */
const setJson = (text: string) => fireEvent.change(screen.getByLabelText('Document (JSON)'), { target: { value: text } })
const location = () => screen.findByRole('status', { name: 'Current location' })

describe('ContentFormPage (spec 008, US4)', () => {
  afterEach(() => jest.restoreAllMocks())

  it('fills an edited content’s name, language and document as indented JSON (scenario 7)', async () => {
    render(EDIT)
    const json = await ready()
    expect(screen.getByRole('heading', { name: 'Content "English – starter levels"' })).toBeInTheDocument()
    expect(screen.getByLabelText('Name')).toHaveValue('English – starter levels')
    expect(screen.getByRole('combobox', { name: 'Language' })).toHaveValue('en')
    expect(json).toHaveValue(JSON.stringify(ftmEnglishStarter, null, 2))
    expect(screen.getByRole('button', { name: 'Load from file' })).toBeInTheDocument()
  })

  it('preselects the language carried over from the filter on a new content (scenario 7)', async () => {
    render(`${NEW}?lang=sw`)
    await ready()
    expect(screen.getByRole('heading', { name: 'New content' })).toBeInTheDocument()
    expect(screen.getByRole('combobox', { name: 'Language' })).toHaveValue('sw')
  })

  it('loads a file’s text into the document field without sending anything (scenario 8)', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    const update = jest.spyOn(mock.api.appContents, 'update')
    render(EDIT, 'user', mock)
    await ready()
    await userEvent.upload(screen.getByLabelText('Choose a JSON file'), new File(['{"title":"From file"}'], 'doc.json', { type: 'application/json' }))
    expect(await ready()).toHaveValue('{"title":"From file"}')
    expect(update).not.toHaveBeenCalled()
  })

  it.each([
    ['an empty name', () => userEvent.clear(screen.getByLabelText('Name')), 'Name', 'Name is required.'],
    [
      'no language',
      () => userEvent.selectOptions(screen.getByRole('combobox', { name: 'Language' }), ''),
      'Language',
      'Choose a language.',
    ],
    ['text that isn’t JSON', () => setJson('{'), 'Document (JSON)', /^The document isn't valid JSON: /],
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

  it('creates a content and opens the app’s page (scenario 10)', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    render(`${NEW}?lang=sw`, 'user', mock)
    await ready()
    await userEvent.type(screen.getByLabelText('Name'), 'Swahili starter')
    setJson(JSON.stringify(ftmEnglishStarter))
    await userEvent.click(screen.getByRole('button', { name: 'Create content' }))
    expect(await location()).toHaveTextContent(`/apps/${FTM}`)
    expect(mock.controls.db.appContents.find((c) => c.name === 'Swahili starter')).toMatchObject({ langCode: 'sw', data: ftmEnglishStarter })
  })

  it('saves an existing content with name, language and document, and confirms (scenario 10)', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    const update = jest.spyOn(mock.api.appContents, 'update')
    render(EDIT, 'user', mock)
    await ready()
    await userEvent.clear(screen.getByLabelText('Name'))
    await userEvent.type(screen.getByLabelText('Name'), 'Renamed')
    setJson(JSON.stringify({ ...ftmEnglishStarter, title: 'Feed me' }))
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(await screen.findByText('Content saved')).toBeInTheDocument()
    expect(update).toHaveBeenCalledWith(FTM, STARTER, { name: 'Renamed', langCode: 'en', data: { ...ftmEnglishStarter, title: 'Feed me' } })
    expect(screen.getByRole('heading', { name: 'Content "Renamed"' })).toBeInTheDocument()
  })

  it('lists the server’s 422 problems as path: message (scenario 11)', async () => {
    render(EDIT)
    await ready()
    setJson('{}')
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent(/^Content does not match the app's schema \(\d+ problems\)/)
    expect(within(alert).getByText("(document): must have required property 'title'")).toBeInTheDocument()
  })

  it('shows other refusals’ messages, e.g. a duplicate name (scenario 11)', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    render(`${NEW}?lang=en`, 'user', mock)
    await ready()
    await userEvent.type(screen.getByLabelText('Name'), 'English – starter levels')
    setJson(JSON.stringify(ftmEnglishStarter))
    await userEvent.click(screen.getByRole('button', { name: 'Create content' }))
    expect(await screen.findByText('A content named "English – starter levels" already exists in "en"')).toBeInTheDocument()
  })

  it('deletes after confirming and opens the app’s page; cancelling keeps it', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    render(EDIT, 'user', mock)
    await ready()
    await userEvent.click(screen.getByRole('button', { name: 'Delete' }))
    await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Cancel' }))
    expect(mock.controls.db.appContents).toHaveLength(1)
    await userEvent.click(screen.getByRole('button', { name: 'Delete' }))
    await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Delete' }))
    expect(await location()).toHaveTextContent(`/apps/${FTM}`)
    expect(mock.controls.db.appContents).toHaveLength(0)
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

  it('is read-only for contributors (scenario 13)', async () => {
    render(EDIT, 'contributor')
    const json = await ready()
    expect(json).toHaveAttribute('readonly')
    expect(screen.getByLabelText('Name')).toBeDisabled()
    expect(screen.getByRole('combobox', { name: 'Language' })).toBeDisabled()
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

  it('shows a load failure with a retry', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    jest.spyOn(mock.api.appContents, 'get').mockRejectedValueOnce(new ApiError('Database unavailable', 500))
    render(EDIT, 'user', mock)
    expect(await screen.findByText("Couldn't load the content: Database unavailable")).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await ready()).toBeInTheDocument()
  })

  it('shows contributors not authorized on /apps/:id/contents/new (scenario 13)', async () => {
    renderApp({ url: NEW, signedInAs: 'contributor' })
    expect(await screen.findByRole('heading', { name: 'Not authorized' })).toBeInTheDocument()
  })

  it('has no axe violations', async () => {
    const { container } = render(EDIT)
    await ready()
    expect(await axe(container)).toHaveNoViolations()
  })
})
