import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'jest-axe'

import type { CmsApi, RequirementRule, RequirementVersionSummary, Role } from '@/shared/api'
import { createMockApi } from '@/shared/api/mock/createMockApi'
import { renderRoute } from '@/test/render'

import { RequirementVersionsPage } from './RequirementVersionsPage'

const PATH = '/inventory/requirements/:engine/versions'
const ENGINE = 'word-garden'
const GAME = { engineSlug: ENGINE, coreSlug: null }

const rule = (key: string, minCount: number): RequirementRule => ({
  key,
  label: `Rule ${key}`,
  assetType: 'word',
  filter: {},
  minCount,
  allMustPass: false,
  validations: [{ type: 'audioRequired', severity: 'blocking' }],
})

/** A mock API with two saved versions of the game's list (the first active), seen by `role`. */
async function withVersions(role: Role = 'admin') {
  const mock = createMockApi({ signedInAs: 'admin' })
  await mock.api.requirements.save(GAME, { note: 'first', rules: [rule('a', 2)], baseRevision: null })
  await mock.api.requirements.save(GAME, { note: '', rules: [rule('a', 2), rule('b', 1)], baseRevision: 1 })
  mock.controls.signInAs(role)
  return mock
}

/** The page inside the session guard; who is signed in comes from the mock's controls (`withVersions(role)`). */
function renderPage(mock: { api: CmsApi; controls: ReturnType<typeof createMockApi>['controls'] }, url = `/inventory/requirements/${ENGINE}/versions`) {
  return renderRoute(<RequirementVersionsPage />, { path: PATH, url, requireSession: true, api: mock.api, controls: mock.controls })
}

const versionsTable = async () => {
  await screen.findByRole('heading', { level: 1, name: 'Requirement versions' })
  const tables = await screen.findAllByRole('table')
  return tables[0] as HTMLElement
}
const changeLog = () => screen.getByRole('region', { name: 'Change log' })

describe('RequirementVersionsPage (piece 11, D3; Git Issue #75, US3)', () => {
  it('lists every version newest first, the active one marked, with its source, note, rule count, time and author', async () => {
    renderPage(await withVersions())
    const rows = within(await versionsTable()).getAllByRole('row').slice(1)
    expect(rows).toHaveLength(2)
    expect(rows[0]).toHaveTextContent(/^2/)
    expect(within(rows[0] as HTMLElement).queryByText('active')).not.toBeInTheDocument()
    expect(within(rows[0] as HTMLElement).getByText('none')).toBeInTheDocument()
    expect(rows[0]).toHaveTextContent('saved by an admin')
    expect(rows[1]).toHaveTextContent(/^1 active/)
    expect(rows[1]).toHaveTextContent('first')
    expect(within(rows[1] as HTMLElement).getAllByRole('cell')[3]).toHaveTextContent('1')
    expect(within(rows[0] as HTMLElement).getAllByRole('cell')[3]).toHaveTextContent('2')
    expect(rows[0]).toHaveTextContent('admin@')
  })

  it('shows a version’s rules behind "Show rules", and hides them again', async () => {
    renderPage(await withVersions())
    const row = within(await versionsTable()).getAllByRole('row')[1] as HTMLElement
    const toggle = within(row).getByRole('button', { name: 'Show rules' })
    expect(toggle).toHaveAttribute('aria-expanded', 'false')
    await userEvent.click(toggle)
    expect(await screen.findByText('Rule b')).toBeInTheDocument()
    expect(within(row).getByRole('button', { name: 'Hide rules' })).toHaveAttribute('aria-expanded', 'true')
    await userEvent.click(within(row).getByRole('button', { name: 'Hide rules' }))
    expect(screen.queryByText('Rule b')).not.toBeInTheDocument()
  })

  it('lets an admin activate a version after confirming, and logs it; Cancel changes nothing', async () => {
    const mock = await withVersions()
    renderPage(mock)
    const row = () => within(screen.getAllByRole('table')[0] as HTMLElement).getAllByRole('row')[1] as HTMLElement
    await versionsTable()
    await userEvent.click(within(row()).getByRole('button', { name: 'Activate' }))
    const dialog = await screen.findByRole('alertdialog', { name: 'Make version 2 the active one?' })
    expect(dialog).toHaveTextContent('From now on, game "word-garden" is checked against version 2.')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }))
    expect((await mock.api.requirements.versions(GAME)).find((v) => v.active)?.revision).toBe(1)

    await userEvent.click(within(row()).getByRole('button', { name: 'Activate' }))
    await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Activate' }))
    expect(await screen.findByText('Version 2 is now active')).toBeInTheDocument()
    expect(await within(changeLog()).findByText('Activated version 2 (was 1)')).toBeInTheDocument()
    expect((await mock.api.requirements.versions(GAME)).find((v) => v.active)?.revision).toBe(2)
  })

  it.each<Role>(['user', 'contributor'])('gives a %s no "Activate" and no "Edit list"', async (role) => {
    renderPage(await withVersions(role))
    await versionsTable()
    expect(screen.queryByRole('button', { name: 'Activate' })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Edit list' })).not.toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: 'Show rules' })).toHaveLength(2)
  })

  it('gives an admin "Edit list", to the editor of the same list', async () => {
    renderPage(await withVersions())
    await versionsTable()
    expect(screen.getByRole('link', { name: 'Edit list' })).toHaveAttribute('href', `/inventory/requirements/${ENGINE}/edit`)
  })

  it.each([
    ['', `/activity-library?engine=${ENGINE}`],
    ['?book=the-fox', `/activity-library?engine=${ENGINE}&book=the-fox`],
  ])('links "Back to the activity library" to the game or the book (%s) on the activity library (Git Issue #75)', async (query, href) => {
    renderPage(createMockApi({ signedInAs: 'user' }), `/inventory/requirements/${ENGINE}/versions${query}`)
    await screen.findByRole('heading', { level: 1, name: 'Requirement versions' })
    expect(screen.getByRole('link', { name: 'Back to the activity library' })).toHaveAttribute('href', href)
    expect(screen.queryByRole('link', { name: 'Back to results' })).not.toBeInTheDocument()
  })

  it.each([
    ['admin', 'Activate it below to check against it.'],
    ['user', 'An admin can activate it.'],
  ] as const)('tells %s that a version from an uploaded ZIP isn’t used yet', async (role, ending) => {
    const mock = await withVersions(role)
    const zip: RequirementVersionSummary = {
      ...GAME,
      revision: 3,
      note: '',
      source: 'package',
      active: false,
      savedAt: '2026-12-14T09:00:00.000Z',
      savedBy: 'uploader@curiouslearning.org',
      ruleCount: 1,
    }
    const versions = mock.api.requirements.versions
    const api: CmsApi = {
      ...mock.api,
      requirements: { ...mock.api.requirements, versions: async (scope) => [zip, ...(await versions(scope))] },
    }
    renderPage({ api, controls: mock.controls })
    expect(await screen.findByRole('note')).toHaveTextContent(
      `Version 3 came with a ZIP uploaded by uploader@curiouslearning.org and isn't used yet. ${ending}`,
    )
  })

  it('says so when the list has no versions and nothing is logged', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    renderPage(mock)
    expect(await screen.findByText(/^No versions saved yet\./)).toHaveTextContent('The game uses its built-in draft, if it has one.')
    expect(within(changeLog()).getByText('Nothing yet.')).toBeInTheDocument()
  })

  it('shows the API’s message when the versions can’t be read', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    renderPage(mock, '/inventory/requirements/no-such-game/versions')
    expect(await screen.findByText(/Unknown engine "no-such-game"/)).toBeInTheDocument()
  })

  it('names the book of the game for a book’s list', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    renderPage(mock, `/inventory/requirements/${ENGINE}/versions?book=the-fox`)
    expect(
      await screen.findByText('Every saved version of the list for book "the-fox" of game "word-garden". Only the active version is used.'),
    ).toBeInTheDocument()
  })

  it('has no accessibility violations with a version’s rules shown, and with the activation question open', async () => {
    const { container } = renderPage(await withVersions())
    const row = within(await versionsTable()).getAllByRole('row')[1] as HTMLElement
    await userEvent.click(within(row).getByRole('button', { name: 'Show rules' }))
    await screen.findByText('Rule b')
    expect(await axe(container)).toHaveNoViolations()
    await userEvent.click(within(row).getByRole('button', { name: 'Activate' }))
    await screen.findByRole('alertdialog')
    expect(await axe(document.body)).toHaveNoViolations()
  })
})
