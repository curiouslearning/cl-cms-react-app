import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'jest-axe'

import { ApiError, type Role } from '@/shared/api'
import { createMockApi } from '@/shared/api/mock/createMockApi'
import { APP_SEED_IDS } from '@/shared/api/mock/seed'
import { PREVIEW_SEED_IDS } from '@/shared/api/mock/seedApps'
import { renderRoute } from '@/test/render'

import { AppDetailPage } from './AppDetailPage'

const FTM = APP_SEED_IDS.ftm
const WG = APP_SEED_IDS.wordGarden
const PREVIEW = PREVIEW_SEED_IDS.app
const NOW = new Date('2026-10-13T08:30:00.000Z')

function render(role: Role = 'user', mock = createMockApi({ signedInAs: role, now: () => NOW }), url = `/apps/${FTM}`) {
  return renderRoute(<AppDetailPage />, { path: '/apps/:id', url, role, api: mock.api, controls: mock.controls })
}
const info = async () => within(await screen.findByRole('region', { name: 'Feed The Monster' }))
const detail = (term: string) => screen.getByText(term, { selector: 'dt' }).nextElementSibling?.textContent

describe('AppDetailPage (spec 008, US3)', () => {
  afterEach(() => jest.restoreAllMocks())

  it('shows the name, URL (opening in a new tab), the active schema version and revision, and last update (scenario 1; spec 013, US4 scenario 2)', async () => {
    render()
    const card = await info()
    expect(card.getByRole('heading', { level: 2, name: 'Feed The Monster' })).toBeInTheDocument()
    const link = card.getByRole('link', { name: 'http://localhost:5720/' })
    expect(link).toHaveAttribute('href', 'http://localhost:5720/')
    expect(link).toHaveAttribute('target', '_blank')
    expect(link).toHaveAttribute('rel', 'noopener noreferrer')
    expect(detail('Schema version')).toBe('2.1.0 (revision 1, active)')
    expect(screen.queryByText('Latest revision', { selector: 'dt' })).not.toBeInTheDocument()
    expect(card.queryByRole('button', { name: 'Reload schema' })).not.toBeInTheDocument()
    expect(screen.queryByText('Schema address', { selector: 'dt' })).not.toBeInTheDocument()
    expect(detail('Updated')).toMatch(/^2026-09-29 10:00/)
    expect(card.getByRole('link', { name: 'Schema versions' })).toHaveAttribute('href', `/apps/${FTM}/schema/versions`)
  })

  it('says when the latest revision is saved but not active (spec 013, US4 scenario 2)', async () => {
    render('user', createMockApi({ signedInAs: 'user' }), `/apps/${PREVIEW}`)
    await screen.findByRole('region', { name: 'FTM references preview' })
    expect(detail('Latest revision')).toBe('Revision 2 is saved but not active.')
  })

  it('prompts admins to import for an app that needs an import, with the reasons (spec 013, US3 scenario 6)', async () => {
    render('admin', createMockApi({ signedInAs: 'admin' }), `/apps/${WG}`)
    await screen.findByRole('region', { name: 'Word Garden (legacy)' })
    expect(detail('Schema version')).toBe('Needs import')
    const note = screen.getByRole('note')
    expect(note).toHaveTextContent('This app needs an import')
    expect(note).toHaveTextContent('The definition "node" uses itself')
    expect(within(note).getByRole('link', { name: 'Import a schema in the builder' })).toHaveAttribute('href', `/apps/${WG}/schema`)
  })

  it('offers admins to build or import the first version of an app without a schema (contract v5.1 §10)', async () => {
    const mock = createMockApi({ signedInAs: 'admin' })
    const blank = await mock.api.apps.create({ name: 'Blank', url: 'https://blank.example.org/' })
    const { container } = render('admin', mock, `/apps/${blank.id}`)
    await screen.findByRole('region', { name: 'Blank' })
    expect(detail('Schema version')).toBe('None yet')
    const note = screen.getByRole('note')
    expect(note).toHaveTextContent('This app has no schema yet.')
    expect(note).not.toHaveTextContent('needs an import')
    expect(within(note).getByRole('link', { name: 'Build the first version' })).toHaveAttribute('href', `/apps/${blank.id}/schema`)
    expect(within(note).getByRole('link', { name: 'Import a JSON Schema' })).toHaveAttribute('href', `/apps/${blank.id}/schema?import=1`)
    expect(await axe(container)).toHaveNoViolations()
  })

  it('tells editors that an admin has to give an app without a schema its first version', async () => {
    const admin = createMockApi({ signedInAs: 'admin' })
    const blank = await admin.api.apps.create({ name: 'Blank', url: 'https://blank.example.org/' })
    admin.controls.signInAs('user')
    render('user', admin, `/apps/${blank.id}`)
    await screen.findByRole('region', { name: 'Blank' })
    const note = screen.getByRole('note')
    expect(note).toHaveTextContent('An admin has to build or import its first version before contents can be added.')
    expect(within(note).queryByRole('link')).not.toBeInTheDocument()
  })

  it.each<Role>(['user', 'contributor'])('offers %s no Edit, Edit schema or Delete (scenario 6; US2 scenario 10)', async (role) => {
    render(role)
    const card = await info()
    expect(card.queryByRole('button', { name: 'Reload schema' })).not.toBeInTheDocument()
    expect(card.queryByRole('button', { name: 'Delete' })).not.toBeInTheDocument()
    expect(card.queryByRole('link', { name: 'Edit' })).not.toBeInTheDocument()
    expect(card.queryByRole('link', { name: 'Edit schema' })).not.toBeInTheDocument()
  })

  it('links admins to the edit form and to the schema builder (spec 013, US1 scenario 11)', async () => {
    render('admin')
    const card = await info()
    expect(card.getByRole('link', { name: 'Edit' })).toHaveAttribute('href', `/apps/${FTM}/edit`)
    expect(card.getByRole('link', { name: 'Edit schema' })).toHaveAttribute('href', `/apps/${FTM}/schema`)
  })

  it('refuses to delete an app with contents with the server’s 409, and keeps it (US2 scenario 11)', async () => {
    render('admin')
    const card = await info()
    await userEvent.click(card.getByRole('button', { name: 'Delete' }))
    await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Delete' }))
    expect(await card.findByText('App "Feed The Monster" has 1 content and cannot be deleted')).toBeInTheDocument()
  })

  it('deletes an app after confirming and opens the list; cancelling keeps it (US2 scenario 11)', async () => {
    const mock = createMockApi({ signedInAs: 'admin' })
    await mock.api.appContents.remove(FTM, APP_SEED_IDS.ftmEnglishStarter)
    render('admin', mock)
    const card = await info()
    await userEvent.click(card.getByRole('button', { name: 'Delete' }))
    await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Cancel' }))
    expect(mock.controls.db.apps.some((a) => a.id === FTM)).toBe(true)
    await userEvent.click(card.getByRole('button', { name: 'Delete' }))
    const dialog = within(await screen.findByRole('alertdialog', { name: 'Delete app "Feed The Monster"?' }))
    await userEvent.click(dialog.getByRole('button', { name: 'Delete' }))
    expect(await screen.findByRole('status', { name: 'Current location' })).toHaveTextContent('/apps')
    expect(mock.controls.db.apps.some((a) => a.id === FTM)).toBe(false)
  })

  it('says when the app doesn’t exist (US2 scenario 12)', async () => {
    render('user', undefined, '/apps/nope')
    expect(await screen.findByRole('heading', { name: 'App not found' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Back to apps' })).toHaveAttribute('href', '/apps')
  })

  it('treats the API’s 400 for a malformed id as not found (HTTP mode)', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    jest.spyOn(mock.api.apps, 'get').mockRejectedValue(new ApiError('Invalid request: id: Invalid uuid', 400))
    render('user', mock, '/apps/not-a-uuid')
    expect(await screen.findByRole('heading', { name: 'App not found' })).toBeInTheDocument()
  })

  it('shows a load failure with a retry', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    jest.spyOn(mock.api.apps, 'get').mockRejectedValueOnce(new ApiError('Database unavailable', 500))
    render('user', mock)
    expect(await screen.findByText("Couldn't load the app: Database unavailable")).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await info()).toBeDefined()
  })

  it('has no axe violations', async () => {
    const { container } = render('admin')
    await info()
    expect(await axe(container)).toHaveNoViolations()
  })
})

describe('AppDetailPage: the schema a game upload proposed (Git Issue 119)', () => {
  afterEach(() => jest.restoreAllMocks())
  const note = async () => within(await screen.findByRole('note', { name: 'Proposed schema' }))

  it.each<Role>(['contributor', 'user', 'admin'])('tells %s that a proposal waits for an admin, read only; the builder link is for admins', async (role) => {
    render(role)
    const proposal = await note()
    expect(
      proposal.getByText(/^A proposed schema from the latest engine upload is waiting for an admin: version 2\.2\.0, from an upload of feed-the-monster by editor@curiouslearning\.org on /),
    ).toBeInTheDocument()
    expect(proposal.getByText('2026-09-28 10:00')).toBeInTheDocument()
    expect(proposal.queryByRole('button')).toBeNull()
    if (role === 'admin') expect(proposal.getByRole('link', { name: 'Open the proposal' })).toHaveAttribute('href', `/apps/${FTM}/schema`)
    else expect(proposal.queryByRole('link')).toBeNull()
  })

  it('has no axe violations with the proposal note', async () => {
    const { container } = render('admin')
    await note()
    expect(await axe(container)).toHaveNoViolations()
  })

  it('shows no note without a proposal, or when it cannot be read', async () => {
    const empty = createMockApi({ signedInAs: 'user', now: () => NOW })
    empty.controls.db.schemaProposals = []
    const none = jest.spyOn(empty.api.schemas, 'proposal')
    const view = render('user', empty)
    await info()
    await waitFor(() => expect(none).toHaveBeenCalledWith(FTM))
    await act(() => none.mock.results[0]?.value)
    expect(screen.queryByRole('note', { name: 'Proposed schema' })).toBeNull()
    view.unmount()
    const failing = createMockApi({ signedInAs: 'user', now: () => NOW })
    const refused = jest.spyOn(failing.api.schemas, 'proposal').mockRejectedValue(new ApiError('boom', 500))
    render('user', failing)
    await info()
    await waitFor(() => expect(refused).toHaveBeenCalledWith(FTM))
    await act(async () => {
      await refused.mock.results[0]?.value.catch(() => undefined)
    })
    expect(screen.queryByRole('note', { name: 'Proposed schema' })).toBeNull()
  })
})
