import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'jest-axe'

import { renderApp } from '@/app/test/renderApp'
import { ApiError, type Role } from '@/shared/api'
import { createMockApi } from '@/shared/api/mock/createMockApi'
import { APP_SEED_IDS } from '@/shared/api/mock/seed'
import { renderRoute } from '@/test/render'

import { AppFormPage } from './AppFormPage'

const FTM = APP_SEED_IDS.ftm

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

describe('AppFormPage: create (spec 008, US2; spec 013, US4 scenario 1)', () => {
  afterEach(() => jest.restoreAllMocks())

  it('designs the schema in the builder from an empty document, 1.0.0, and creates the app with it', async () => {
    const mock = createMockApi({ signedInAs: 'admin' })
    const create = jest.spyOn(mock.api.apps, 'create')
    render('/apps/new', mock)
    await form()
    expect(screen.getByRole('textbox', { name: 'Schema version' })).toHaveValue('1.0.0')
    const tree = within(screen.getByRole('list', { name: 'Schema fields' }))
    expect(tree.getAllByRole('listitem')).toHaveLength(1)
    await fill('  Demo  ', 'https://demo.example.org/play?x=1')
    await userEvent.click(tree.getByRole('button', { name: 'Add field to Document' }))
    await userEvent.click(screen.getByRole('button', { name: 'Create app' }))
    expect(await location()).toHaveTextContent(/^\/apps\/[0-9a-f-]{36}$/)
    expect(create).toHaveBeenCalledWith({
      name: 'Demo',
      url: 'https://demo.example.org/play?x=1',
      definition: { format: 'cms-definition/1', schemaVersion: '1.0.0', root: { type: 'object', fields: [{ key: 'field 1', required: false, node: { type: 'string' } }] }, definitions: {} },
    })
    expect(await screen.findByText('App "Demo" created with schema 1.0.0')).toBeInTheDocument()
  })

  it('shows the server’s problems in the builder when it refuses the schema (422), creating nothing', async () => {
    const mock = createMockApi({ signedInAs: 'admin' })
    render('/apps/new', mock)
    await form()
    await fill('Demo', 'https://demo.example.org/')
    await userEvent.clear(screen.getByRole('textbox', { name: 'Schema version' }))
    await userEvent.type(screen.getByRole('textbox', { name: 'Schema version' }), 'one')
    await userEvent.click(screen.getByRole('button', { name: 'Create app' }))
    expect(await screen.findByText('The server refused the schema: fix the problems shown in the builder.')).toBeInTheDocument()
    expect(within(screen.getByRole('region', { name: 'Problems' })).getByText(/is not a semantic version/)).toBeInTheDocument()
    expect(mock.controls.db.apps.some((a) => a.name === 'Demo')).toBe(false)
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
    expect(screen.getByText('Saving…')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Create app' }))
    expect(create).toHaveBeenCalledTimes(1)
    finish()
    expect(await screen.findByText('Stopped')).toBeInTheDocument()
  })

  it('has no axe violations', async () => {
    const { container } = render('/apps/new')
    await form()
    expect(await axe(container)).toHaveNoViolations()
  })
})

describe('AppFormPage: edit (spec 008, US2; spec 013, US4 scenario 3)', () => {
  afterEach(() => jest.restoreAllMocks())

  it('is filled from the app and has no schema in it', async () => {
    render(`/apps/${FTM}/edit`)
    await form()
    expect(screen.getByLabelText('Name')).toHaveValue('Feed The Monster')
    expect(screen.getByLabelText('URL')).toHaveValue('http://localhost:5720/')
    expect(screen.getByText('The schema is edited in the app’s schema builder, as versions.')).toBeInTheDocument()
    expect(screen.queryByRole('list', { name: 'Schema fields' })).not.toBeInTheDocument()
  })

  it('sends only the changed fields (scenario 9)', async () => {
    const mock = createMockApi({ signedInAs: 'admin' })
    const update = jest.spyOn(mock.api.apps, 'update')
    render(`/apps/${FTM}/edit`, mock)
    await form()
    await fill('FTM', 'http://localhost:5720/')
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(await location()).toHaveTextContent(`/apps/${FTM}`)
    expect(update).toHaveBeenCalledWith(FTM, { name: 'FTM' })
    expect(await screen.findByText('App "FTM" saved')).toBeInTheDocument()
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
