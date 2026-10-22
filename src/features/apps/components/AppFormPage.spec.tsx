import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'jest-axe'

import { renderApp } from '@/app/test/renderApp'
import { ApiError, type Role } from '@/shared/api'
import { createMockApi } from '@/shared/api/mock/createMockApi'
import { APP_SEED_IDS } from '@/shared/api/mock/seed'
import { renderRoute } from '@/test/render'

import { AppFormPage } from './AppFormPage'

const FTM = APP_SEED_IDS.ftm
const schemaFile = (content: unknown, name = 'schema.json') =>
  new File([typeof content === 'string' ? content : JSON.stringify(content)], name, { type: 'application/json' })

function render(url: string, mock = createMockApi({ signedInAs: 'admin' }), role: Role = 'admin') {
  const path = url === '/apps/new' ? '/apps/new' : '/apps/:id/edit'
  return renderRoute(<AppFormPage />, { path, url, role, api: mock.api, controls: mock.controls })
}
const location = () => screen.findByRole('status', { name: 'Current location' })
const form = () => screen.findByRole('button', { name: /^(Create app|Save)$/ })

async function fill(name: string, url: string) {
  await userEvent.clear(screen.getByLabelText('Name'))
  if (name) await userEvent.type(screen.getByLabelText('Name'), name)
  await userEvent.clear(screen.getByLabelText('URL'))
  if (url) await userEvent.type(screen.getByLabelText('URL'), url)
}

describe('AppFormPage: create (spec 008, US2; contract v2)', () => {
  afterEach(() => jest.restoreAllMocks())

  it('loads the schema from the app by default, saying from where, and sends no schema (scenarios 1, 6)', async () => {
    const mock = createMockApi({ signedInAs: 'admin' })
    const create = jest.spyOn(mock.api.apps, 'create')
    render('/apps/new', mock)
    await form()
    expect(screen.getByRole('radio', { name: 'Load from the app' })).toBeChecked()
    expect(screen.queryByRole('radio', { name: 'Keep the current schema' })).not.toBeInTheDocument()
    expect(screen.getByText("Enter the app's URL to see where the schema will be loaded from.")).toBeInTheDocument()
    await fill('  Demo  ', 'https://demo.example.org/play?x=1')
    expect(
      screen.getByText('The schema will be loaded from https://demo.example.org/play/content-schema.json when you save.'),
    ).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Create app' }))
    expect(await location()).toHaveTextContent(/^\/apps\/[0-9a-f-]{36}$/)
    expect(create).toHaveBeenCalledWith({ name: 'Demo', url: 'https://demo.example.org/play?x=1' })
    expect(await screen.findByText('App "Demo" created, schema 2.1.0 loaded from the app')).toBeInTheDocument()
  })

  it('shows the server’s message when the schema can’t be loaded, creating nothing (scenario 7)', async () => {
    const mock = createMockApi({ signedInAs: 'admin' })
    render('/apps/new', mock)
    await form()
    await fill('Gone', 'https://gone.invalid/')
    await userEvent.click(screen.getByRole('button', { name: 'Create app' }))
    expect(
      await screen.findByText("Could not fetch the app schema from https://gone.invalid/content-schema.json: the host could not be reached"),
    ).toBeInTheDocument()
    // Only the seed's apps.
    expect(mock.controls.db.apps).toHaveLength(3)
  })

  it('shows the schema address of an app URL that names a file, without the file (amended contract §4)', async () => {
    render('/apps/new')
    await form()
    await fill('Demo', 'http://localhost:8080/index.html?x=1#y')
    expect(screen.getByText('The schema will be loaded from http://localhost:8080/content-schema.json when you save.')).toBeInTheDocument()
  })

  it('uploads a schema file instead, showing its version before saving (scenarios 1, 6)', async () => {
    const mock = createMockApi({ signedInAs: 'admin' })
    const create = jest.spyOn(mock.api.apps, 'create')
    render('/apps/new', mock)
    await form()
    await fill('Gone', 'https://gone.invalid/')
    await userEvent.click(screen.getByRole('radio', { name: 'Upload a schema file' }))
    expect(screen.getByText('No file chosen yet.')).toBeInTheDocument()
    const schema = { type: 'object', 'x-schema-version': '2.0.0' }
    await userEvent.upload(screen.getByLabelText('Schema file (JSON)'), schemaFile(schema))
    expect(await screen.findByText('Schema version: 2.0.0')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Create app' }))
    expect(await location()).toHaveTextContent(/^\/apps\/[0-9a-f-]{36}$/)
    expect(create).toHaveBeenCalledWith({ name: 'Gone', url: 'https://gone.invalid/', schema })
    expect(await screen.findByText('App "Gone" created, schema 2.0.0 from the file')).toBeInTheDocument()
  })

  it.each([
    ['not JSON', '{ nope', /^The file isn't valid JSON: /],
    ['not an object', '[1]', /^The schema must be a JSON object\.$/],
    ['without x-schema-version', '{"type":"object"}', /^The schema has no string "x-schema-version"\.$/],
  ])('refuses a file that is %s, and saves nothing (scenarios 2, 3)', async (_, text, problem) => {
    const mock = createMockApi({ signedInAs: 'admin' })
    const create = jest.spyOn(mock.api.apps, 'create')
    render('/apps/new', mock)
    await form()
    await fill('Demo', 'https://demo.example.org/')
    await userEvent.click(screen.getByRole('radio', { name: 'Upload a schema file' }))
    await userEvent.upload(screen.getByLabelText('Schema file (JSON)'), schemaFile(text))
    expect(await screen.findByText(problem)).toBeInTheDocument()
    expect(screen.getByLabelText('Schema file (JSON)')).toHaveAttribute('aria-invalid', 'true')
    await userEvent.click(screen.getByRole('button', { name: 'Create app' }))
    expect(create).not.toHaveBeenCalled()
  })

  it('replaces a valid file’s version with a second, invalid file’s problem (edge case)', async () => {
    render('/apps/new')
    await form()
    await userEvent.click(screen.getByRole('radio', { name: 'Upload a schema file' }))
    await userEvent.upload(screen.getByLabelText('Schema file (JSON)'), schemaFile({ 'x-schema-version': '2.0.0' }))
    expect(await screen.findByText('Schema version: 2.0.0')).toBeInTheDocument()
    await userEvent.upload(screen.getByLabelText('Schema file (JSON)'), schemaFile('[]'))
    expect(await screen.findByText('The schema must be a JSON object.')).toBeInTheDocument()
    expect(screen.queryByText('Schema version: 2.0.0')).not.toBeInTheDocument()
  })

  it('requires a file when uploading (scenario 5)', async () => {
    const mock = createMockApi({ signedInAs: 'admin' })
    const create = jest.spyOn(mock.api.apps, 'create')
    render('/apps/new', mock)
    await form()
    await fill('Demo', 'https://demo.example.org/')
    await userEvent.click(screen.getByRole('radio', { name: 'Upload a schema file' }))
    await userEvent.click(screen.getByRole('button', { name: 'Create app' }))
    expect(screen.getByText('Choose a schema file.')).toBeInTheDocument()
    expect(create).not.toHaveBeenCalled()
  })

  it.each([
    ['', 'https://x.org/', 'Name', 'Name is required.'],
    ['x'.repeat(101), 'https://x.org/', 'Name', 'Name must be at most 100 characters.'],
    ['Demo', '', 'URL', 'URL is required.'],
    ['Demo', '/play', 'URL', 'URL must be an absolute http or https address, e.g. https://example.org/.'],
    ['Demo', 'https://u:p@x.org/', 'URL', 'URL must not contain a username or password.'],
  ])('names the problem next to the field and sends nothing: %j %j (scenario 4)', async (name, url, field, problem) => {
    const mock = createMockApi({ signedInAs: 'admin' })
    const create = jest.spyOn(mock.api.apps, 'create')
    render('/apps/new', mock)
    await form()
    await fill(name, url)
    await userEvent.click(screen.getByRole('button', { name: 'Create app' }))
    expect(screen.getByLabelText(field)).toHaveAccessibleDescription(problem)
    expect(screen.getByLabelText(field)).toHaveAttribute('aria-invalid', 'true')
    expect(create).not.toHaveBeenCalled()
  })

  it('shows the server’s conflict message (scenario 7)', async () => {
    render('/apps/new')
    await form()
    await fill('Feed The Monster', 'https://x.org/')
    await userEvent.click(screen.getByRole('button', { name: 'Create app' }))
    expect(await screen.findByText('An app named "Feed The Monster" already exists')).toBeInTheDocument()
  })

  it('ignores a second press while saving, saying what it does', async () => {
    const mock = createMockApi({ signedInAs: 'admin' })
    let finish: () => void = () => undefined
    const create = jest.spyOn(mock.api.apps, 'create').mockImplementation(
      () =>
        new Promise((_, reject) => {
          finish = () => reject(new ApiError('Stopped', 500))
        }),
    )
    render('/apps/new', mock)
    await form()
    await fill('Demo', 'https://demo.example.org/')
    await userEvent.click(screen.getByRole('button', { name: 'Create app' }))
    expect(screen.getByText('Saving and loading the schema…')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Create app' }))
    expect(create).toHaveBeenCalledTimes(1)
    finish()
    expect(await screen.findByText('Stopped')).toBeInTheDocument()
  })

  it('has no axe violations', async () => {
    const { container } = render('/apps/new')
    await form()
    await userEvent.click(screen.getByRole('radio', { name: 'Upload a schema file' }))
    expect(await axe(container)).toHaveNoViolations()
  })
})

describe('AppFormPage: edit (spec 008, US2; contract v2)', () => {
  afterEach(() => jest.restoreAllMocks())

  it('is filled from the app, shows its schema version and the three schema choices (scenario 8)', async () => {
    render(`/apps/${FTM}/edit`)
    await form()
    expect(screen.getByRole('heading', { name: 'Edit app "Feed The Monster"' })).toBeInTheDocument()
    expect(screen.getByLabelText('Name')).toHaveValue('Feed The Monster')
    expect(screen.getByLabelText('URL')).toHaveValue('http://localhost:5720/')
    expect(screen.getByText('Current schema version: 2.1.0')).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: 'Load from the app' })).toBeChecked()
    expect(screen.getByRole('radio', { name: 'Upload a schema file' })).not.toBeChecked()
    expect(screen.getByRole('radio', { name: 'Keep the current schema' })).not.toBeChecked()
  })

  it('saves the changes, then reloads the schema from the new URL (scenario 9)', async () => {
    const mock = createMockApi({ signedInAs: 'admin', fetchSchema: () => ({ type: 'object', 'x-schema-version': '1.1.0' }) })
    const update = jest.spyOn(mock.api.apps, 'update')
    const reload = jest.spyOn(mock.api.apps, 'reloadSchema')
    render(`/apps/${FTM}/edit`, mock)
    await form()
    await fill('Feed The Monster', 'https://ftm.example.org/')
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(await location()).toHaveTextContent(`/apps/${FTM}`)
    expect(update).toHaveBeenCalledWith(FTM, { url: 'https://ftm.example.org/' })
    expect(reload).toHaveBeenCalledWith(FTM)
    expect(update.mock.invocationCallOrder[0]).toBeLessThan(reload.mock.invocationCallOrder[0] ?? 0)
    expect(await screen.findByText('App "Feed The Monster" saved, schema 1.1.0 loaded from the app')).toBeInTheDocument()
    expect(mock.controls.db.apps[0]).toMatchObject({ url: 'https://ftm.example.org/', schemaVersion: '1.1.0' })
  })

  it('reloads without a PATCH when nothing else changed', async () => {
    const mock = createMockApi({ signedInAs: 'admin' })
    const update = jest.spyOn(mock.api.apps, 'update')
    render(`/apps/${FTM}/edit`, mock)
    await form()
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(await location()).toHaveTextContent(`/apps/${FTM}`)
    expect(update).not.toHaveBeenCalled()
    expect(mock.controls.db.apps[0]?.schemaFetchedAt).not.toBeNull()
  })

  it('keeps the current schema, sending only the changed name (scenario 9)', async () => {
    const mock = createMockApi({ signedInAs: 'admin' })
    const update = jest.spyOn(mock.api.apps, 'update')
    const reload = jest.spyOn(mock.api.apps, 'reloadSchema')
    render(`/apps/${FTM}/edit`, mock)
    await form()
    await fill('FTM', 'http://localhost:5720/')
    await userEvent.click(screen.getByRole('radio', { name: 'Keep the current schema' }))
    expect(screen.getByText('The app keeps schema 2.1.0.')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(await location()).toHaveTextContent(`/apps/${FTM}`)
    expect(update).toHaveBeenCalledWith(FTM, { name: 'FTM' })
    expect(reload).not.toHaveBeenCalled()
    expect(await screen.findByText('App "FTM" saved')).toBeInTheDocument()
  })

  it('saves an uploaded schema (scenario 9)', async () => {
    const mock = createMockApi({ signedInAs: 'admin' })
    const update = jest.spyOn(mock.api.apps, 'update')
    render(`/apps/${FTM}/edit`, mock)
    await form()
    await userEvent.click(screen.getByRole('radio', { name: 'Upload a schema file' }))
    const schema = { type: 'object', 'x-schema-version': '3.0.0' }
    await userEvent.upload(screen.getByLabelText('Schema file (JSON)'), schemaFile(schema))
    await screen.findByText('Schema version: 3.0.0')
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(await location()).toHaveTextContent(`/apps/${FTM}`)
    expect(update).toHaveBeenCalledWith(FTM, { schema })
    expect(mock.controls.db.apps[0]?.schemaVersion).toBe('3.0.0')
  })

  it('stays open when the changes are saved but the schema can’t be loaded (scenario 13)', async () => {
    const mock = createMockApi({ signedInAs: 'admin' })
    render(`/apps/${FTM}/edit`, mock)
    await form()
    await fill('Feed The Monster', 'https://ftm.invalid/')
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(
      await screen.findByText(
        "Saved your changes, but the schema couldn't be loaded: Could not fetch the app schema from " +
          'https://ftm.invalid/content-schema.json: the host could not be reached The app keeps schema 2.1.0.',
      ),
    ).toBeInTheDocument()
    expect(screen.queryByRole('status', { name: 'Current location' })).not.toBeInTheDocument()
    expect(mock.controls.db.apps[0]).toMatchObject({ url: 'https://ftm.invalid/', schemaVersion: '2.1.0' })
    // A second save retries only the reload: the URL is already saved.
    const update = jest.spyOn(mock.api.apps, 'update')
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(await screen.findByText(/^The schema couldn't be loaded: /)).toBeInTheDocument()
    expect(update).not.toHaveBeenCalled()
  })

  it('says when the app doesn’t exist (scenario 12)', async () => {
    render('/apps/nope/edit')
    expect(await screen.findByRole('heading', { name: 'App not found' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Back to apps' })).toHaveAttribute('href', '/apps')
  })

  it('treats the API’s 400 for a malformed id as not found (HTTP mode)', async () => {
    const mock = createMockApi({ signedInAs: 'admin' })
    jest.spyOn(mock.api.apps, 'get').mockRejectedValue(new ApiError('Invalid request: id: Invalid uuid', 400))
    render('/apps/not-a-uuid/edit', mock)
    expect(await screen.findByRole('heading', { name: 'App not found' })).toBeInTheDocument()
  })

  it('shows a load failure with a retry', async () => {
    const mock = createMockApi({ signedInAs: 'admin' })
    jest.spyOn(mock.api.apps, 'get').mockRejectedValueOnce(new ApiError('Database unavailable', 500))
    render(`/apps/${FTM}/edit`, mock)
    expect(await screen.findByText("Couldn't load the app: Database unavailable")).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await form()).toBeInTheDocument()
  })

  it('has no axe violations', async () => {
    const { container } = render(`/apps/${FTM}/edit`)
    await form()
    expect(await axe(container)).toHaveNoViolations()
  })
})

describe('app form routes (spec 008, US2 scenario 10)', () => {
  it.each([
    ['/apps/new', 'user'],
    ['/apps/new', 'contributor'],
    [`/apps/${FTM}/edit`, 'user'],
    [`/apps/${FTM}/edit`, 'contributor'],
  ] as const)('shows %s to %s as not authorized', async (url, role) => {
    renderApp({ url, signedInAs: role })
    expect(await screen.findByRole('heading', { name: 'Not authorized' })).toBeInTheDocument()
  })

  it('opens the form for admins', async () => {
    renderApp({ url: '/apps/new', signedInAs: 'admin' })
    await waitFor(() => expect(screen.getByRole('heading', { name: 'New app' })).toBeInTheDocument())
  })
})
