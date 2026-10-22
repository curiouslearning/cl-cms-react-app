import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'jest-axe'

import { ApiError, type Role } from '@/shared/api'
import { createMockApi } from '@/shared/api/mock/createMockApi'
import { APP_SEED_IDS } from '@/shared/api/mock/seed'
import { renderRoute } from '@/test/render'

import { AppDetailPage } from './AppDetailPage'

const FTM = APP_SEED_IDS.ftm
const NOW = new Date('2026-10-13T08:30:00.000Z')

function render(role: Role = 'user', mock = createMockApi({ signedInAs: role, now: () => NOW }), url = `/apps/${FTM}`) {
  return renderRoute(<AppDetailPage />, { path: '/apps/:id', url, role, api: mock.api, controls: mock.controls })
}
const info = async () => within(await screen.findByRole('region', { name: 'Feed The Monster' }))
const detail = (term: string) => screen.getByText(term, { selector: 'dt' }).nextElementSibling?.textContent

describe('AppDetailPage (spec 008, US3)', () => {
  afterEach(() => jest.restoreAllMocks())

  it('shows the name, URL (opening in a new tab), schema version, schema address and source, and last update (scenarios 1, 4)', async () => {
    render()
    const card = await info()
    expect(card.getByRole('heading', { level: 2, name: 'Feed The Monster' })).toBeInTheDocument()
    const link = card.getByRole('link', { name: 'http://localhost:5720/' })
    expect(link).toHaveAttribute('href', 'http://localhost:5720/')
    expect(link).toHaveAttribute('target', '_blank')
    expect(link).toHaveAttribute('rel', 'noopener noreferrer')
    expect(detail('Schema version')).toBe('2.1.0')
    expect(detail('Schema address')).toBe('http://localhost:5720/content-schema.json')
    expect(detail('Schema source')).toBe('Uploaded as a file')
    expect(detail('Updated')).toMatch(/^2026-09-29 10:00/)
  })

  it('shows when a loaded schema was loaded (scenario 4)', async () => {
    const mock = createMockApi({ signedInAs: 'admin', now: () => NOW })
    await mock.api.apps.reloadSchema(FTM)
    render('user', mock)
    await info()
    expect(detail('Schema source')).toMatch(/^Loaded from the app 2026-10-13 08:30/)
  })

  it('reloads the schema for admins, showing the new version and load time (scenario 5)', async () => {
    const mock = createMockApi({
      signedInAs: 'admin',
      now: () => NOW,
      fetchSchema: () => ({ type: 'object', 'x-schema-version': '1.2.0' }),
    })
    render('admin', mock)
    const card = await info()
    await userEvent.click(card.getByRole('button', { name: 'Reload schema' }))
    expect(await screen.findByText('Schema reloaded: version 1.2.0')).toBeInTheDocument()
    expect(detail('Schema version')).toBe('1.2.0')
    expect(detail('Schema source')).toMatch(/^Loaded from the app 2026-10-13 08:30/)
    expect(screen.getByRole('heading', { name: 'Schema 1.2.0' })).toBeInTheDocument()
  })

  it('says so while reloading and ignores a second press (scenario 5)', async () => {
    const mock = createMockApi({ signedInAs: 'admin' })
    let finish: () => void = () => undefined
    const reload = jest.spyOn(mock.api.apps, 'reloadSchema').mockImplementation(
      () =>
        new Promise((_, reject) => {
          finish = () => reject(new ApiError('Stopped', 500))
        }),
    )
    render('admin', mock)
    const card = await info()
    await userEvent.click(card.getByRole('button', { name: 'Reload schema' }))
    await userEvent.click(card.getByRole('button', { name: 'Reloading schema…' }))
    expect(reload).toHaveBeenCalledTimes(1)
    finish()
    expect(await card.findByText('Stopped')).toBeInTheDocument()
  })

  it('shows the server’s message when the reload fails, keeping the app (scenario 6)', async () => {
    const mock = createMockApi({ signedInAs: 'admin' })
    await mock.api.apps.update(FTM, { url: 'https://ftm.invalid/' })
    render('admin', mock)
    const card = await info()
    await userEvent.click(card.getByRole('button', { name: 'Reload schema' }))
    expect(
      await card.findByText("Could not fetch the app schema from https://ftm.invalid/content-schema.json: the host could not be reached"),
    ).toBeInTheDocument()
    expect(detail('Schema version')).toBe('2.1.0')
  })

  it.each<Role>(['user', 'contributor'])('offers %s no Edit, Reload schema or Delete (scenario 6; US2 scenario 10)', async (role) => {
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
