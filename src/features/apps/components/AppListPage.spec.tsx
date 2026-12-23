import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'jest-axe'

import type { Role } from '@/shared/api'
import { createMockApi } from '@/shared/api/mock/createMockApi'
import { APP_SEED_IDS, unlinkedSeed } from '@/shared/api/mock/seed'
import { renderRoute } from '@/test/render'

import { AppListPage } from './AppListPage'

const render = (role: Role = 'user', mock = createMockApi({ signedInAs: role })) =>
  renderRoute(<AppListPage />, { path: '/apps', role, api: mock.api, controls: mock.controls })
const table = () => screen.findByRole('table')
const row = (name: string) => {
  const tr = screen.getByRole('link', { name }).closest('tr')
  if (!tr) throw new Error(`no row for ${name}`)
  return within(tr)
}

describe('AppListPage (spec 008, US1)', () => {
  afterEach(() => jest.restoreAllMocks())

  it('lists the apps by name with URL, schema version, contents and last update (scenario 2)', async () => {
    const mock = createMockApi({ signedInAs: 'admin', seed: unlinkedSeed() })
    await mock.api.apps.create({
      name: 'Alpha',
      url: 'https://alpha.example.org/',
      definition: { format: 'cms-definition/1', schemaVersion: '2.0.0', root: { type: 'object', fields: [] }, definitions: {} },
    })
    render('user', mock)
    const list = within(await table())
    expect(list.getAllByRole('columnheader').map((h) => h.textContent)).toEqual(['Name', 'URL', 'Schema version', 'Engine', 'Contents', 'Updated'])
    expect(list.getAllByRole('link').map((l) => l.textContent)).toEqual(['Alpha', 'Feed The Monster', 'FTM references preview', 'Word Garden (legacy)'])
    // Spec 013, US4 scenario 4: an app that needs an import is marked.
    const legacy = list.getAllByRole('row').find((r) => r.textContent?.startsWith('Word Garden (legacy)'))
    expect(legacy && within(legacy).getByText('Needs import')).toBeInTheDocument()
    const cells = row('Feed The Monster')
      .getAllByRole('cell')
      .map((c) => c.textContent)
    expect(cells.slice(0, 5)).toEqual(['Feed The Monster', 'http://localhost:5720/', '2.1.0', 'Not linked', '1'])
    // The local time (Jest runs in UTC), then its full form, the time's description.
    expect(cells[5]).toMatch(/^2026-09-29 10:00/)
    expect(screen.getByRole('link', { name: 'Feed The Monster' })).toHaveAttribute('href', `/apps/${APP_SEED_IDS.ftm}`)
  })

  it('shows each app\'s engine, or "Not linked" (spec 053, US1 scenario 1)', async () => {
    const mock = createMockApi({ signedInAs: 'admin' })
    await mock.api.apps.update(APP_SEED_IDS.ftm, { engineSlug: 'feed-the-monster' })
    render('contributor', mock)
    await table()
    expect(row('Feed The Monster').getAllByRole('cell')[3]).toHaveTextContent(/^feed-the-monster$/)
    expect(row('Word Garden (legacy)').getAllByRole('cell')[3]).toHaveTextContent(/^Not linked$/)
  })

  it('opens an app from its row', async () => {
    const { router } = render()
    await table()
    await userEvent.click(row('Feed The Monster').getAllByRole('cell')[2] ?? document.body)
    expect(router.state.location.pathname).toBe(`/apps/${APP_SEED_IDS.ftm}`)
  })

  it('offers "New app" to admins only (scenario 3)', async () => {
    render('admin')
    await table()
    expect(screen.getByRole('link', { name: 'New app' })).toHaveAttribute('href', '/apps/new')
  })

  it.each<Role>(['user', 'contributor'])('offers no "New app" to %s', async (role) => {
    render(role)
    await table()
    expect(screen.queryByRole('link', { name: 'New app' })).not.toBeInTheDocument()
  })

  it('says there are no apps yet (scenario 4)', async () => {
    const mock = createMockApi({ signedInAs: 'admin' })
    mock.controls.db.appContents = []
    mock.controls.db.apps = []
    render('admin', mock)
    expect(await screen.findByText('No apps yet — register one with "New app".')).toBeInTheDocument()
  })

  it('shows a load failure with a way to try again (scenario 5)', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    jest.spyOn(mock.api.apps, 'list').mockRejectedValueOnce(new Error('Database unavailable'))
    render('user', mock)
    expect(await screen.findByText('Database unavailable')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Try again to load the apps' }))
    expect(await table()).toBeInTheDocument()
  })

  it('has no axe violations', async () => {
    const { container } = render('admin')
    await table()
    expect(await axe(container)).toHaveNoViolations()
  })
})
