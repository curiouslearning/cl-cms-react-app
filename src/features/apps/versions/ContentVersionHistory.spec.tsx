import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'jest-axe'

import { ApiError, type Role } from '@/shared/api'
import { createMockApi } from '@/shared/api/mock/createMockApi'
import { PREVIEW_SEED_IDS } from '@/shared/api/mock/seedApps'
import { renderRoute } from '@/test/render'

import { ContentFormPage } from '../components/ContentFormPage'

const APP = PREVIEW_SEED_IDS.app

jest.setTimeout(30_000)

function render(contentId: string, role: Role = 'user', mock = createMockApi({ signedInAs: role }), query = '') {
  const view = renderRoute(<ContentFormPage />, { path: '/apps/:id/contents/:contentId', url: `/apps/${APP}/contents/${contentId}${query}`, role, api: mock.api, controls: mock.controls })
  return { ...view, mock }
}
const switcher = () => screen.findByRole('combobox', { name: 'Schema version shown' })

describe('creating a content version for another schema version (spec 013, US9 scenarios 2, 3, 6)', () => {
  afterEach(() => jest.restoreAllMocks())

  it('prepares a copy for the schema version, opens its form with the issues, and stores nothing yet (scenario 2)', async () => {
    const { mock } = render(PREVIEW_SEED_IDS.waiting)
    const prepare = jest.spyOn(mock.api.appContents, 'prepare')
    const before = mock.controls.db.contentVersions.length
    await userEvent.selectOptions(await switcher(), 'Create version for 3.0.0 (revision 2)')
    expect(await screen.findByText(/^New version for 3\.0\.0 \(revision 2\): not saved yet\.$/)).toBeInTheDocument()
    expect(screen.getByText(/^The copy has \d+ problems? for 3\.0\.0: fix them, then save\.$/)).toBeInTheDocument()
    expect(screen.getByText('App: FTM references preview · the form is schema 3.0.0 (revision 2)')).toBeInTheDocument()
    expect(within(screen.getByRole('alert')).getAllByRole('listitem').length).toBeGreaterThan(0)
    expect(prepare).toHaveBeenCalledWith(APP, PREVIEW_SEED_IDS.waiting, { schemaRevision: 2 })
    expect(mock.controls.db.contentVersions).toHaveLength(before)
    await userEvent.click(screen.getByRole('button', { name: 'Discard the copy' }))
    expect(await switcher()).toHaveDisplayValue('2.1.0 (revision 1), active')
  })

  it('saves a valid copy as is, with its target and source (scenario 3)', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    // A copy that fits 3.0.0: the ready content's 3.0.0 document.
    const ready = await mock.api.appContents.get(APP, PREVIEW_SEED_IDS.moved, { schemaRevision: 2 })
    jest.spyOn(mock.api.appContents, 'prepare').mockResolvedValue({ schemaRevision: 2, schemaVersion: '3.0.0', basedOnVersionId: '80000000-0000-4000-8000-000000000104', data: ready.data as Record<string, unknown>, ok: true, issues: [] })
    const update = jest.spyOn(mock.api.appContents, 'update')
    render(PREVIEW_SEED_IDS.waiting, 'user', mock)
    await userEvent.selectOptions(await switcher(), 'Create version for 3.0.0 (revision 2)')
    expect(await screen.findByText('The copy is valid for 3.0.0 and can be saved as is.')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(await screen.findByText('Version for 3.0.0 saved')).toBeInTheDocument()
    expect(update).toHaveBeenCalledWith(APP, PREVIEW_SEED_IDS.waiting, { data: ready.data, schemaRevision: 2, basedOnVersionId: '80000000-0000-4000-8000-000000000104' })
    await waitFor(async () => expect((await mock.api.schemas.readiness(APP, 2)).ready).toBe(true))
  })

  it('explains a content-version refusal (scenario 6)', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    jest.spyOn(mock.api.appContents, 'prepare').mockRejectedValue(new ApiError('Unknown', 422, { code: 'SCHEMA_REVISION_UNKNOWN', details: { schemaRevision: 2 } }))
    render(PREVIEW_SEED_IDS.waiting, 'user', mock)
    await userEvent.selectOptions(await switcher(), 'Create version for 3.0.0 (revision 2)')
    expect(await screen.findByText('Couldn’t prepare the copy: The app has no schema revision 2 any more. Reload the page to see its versions.')).toBeInTheDocument()
  })
})

describe('ContentVersionHistory (spec 013, US9 scenario 5)', () => {
  afterEach(() => jest.restoreAllMocks())

  it('lists every version newest first, with source, base, author, and live or served', async () => {
    render(PREVIEW_SEED_IDS.outdated)
    await switcher()
    await userEvent.click(screen.getByRole('button', { name: 'Show version history' }))
    const items = within(await screen.findByRole('list', { name: 'Content versions' })).getAllByRole('listitem').map((li) => li.textContent)
    expect(items).toEqual([
      expect.stringMatching(/^3\.0\.0 \(revision 2\), saved by an editor by editor@curiouslearning\.org .*, based on the version for 2\.1\.0 \(revision 1\) · live Open$/),
      expect.stringMatching(/^2\.1\.0 \(revision 1\), adopted from the stored document by editor@curiouslearning\.org .* · served Open$/),
    ])
  })

  it('names an AI client’s drafts by their status, and the version accepted from one (Git Issue 120)', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    await mock.api.appContents.acceptDraft(APP, PREVIEW_SEED_IDS.waiting, PREVIEW_SEED_IDS.waitingDraft)
    // A second draft, discarded (the mock has no bearer caller: the test writes it as the API would).
    // Written a minute after the accept above, so it lists first whatever today's date is.
    const draft = mock.controls.db.contentDrafts.find((v) => v.id === PREVIEW_SEED_IDS.waitingDraft)
    if (!draft) throw new Error('The seed changed')
    mock.controls.db.contentDrafts.push({ ...draft, id: '80000000-0000-4000-8000-0000000009d2', status: 'pending', createdAt: new Date(Date.now() + 60_000).toISOString() })
    await mock.api.appContents.discardDraft(APP, PREVIEW_SEED_IDS.waiting, '80000000-0000-4000-8000-0000000009d2')
    render(PREVIEW_SEED_IDS.waiting, 'user', mock)
    await switcher()
    await userEvent.click(screen.getByRole('button', { name: 'Show version history' }))
    const items = within(await screen.findByRole('list', { name: 'Content versions' })).getAllByRole('listitem').map((li) => li.textContent)
    expect(items).toEqual([
      expect.stringMatching(/^2\.1\.0 \(revision 1\), written by an AI client by editor@curiouslearning\.org .* · draft, discarded by editor@curiouslearning\.org Open$/),
      expect.stringMatching(/^2\.1\.0 \(revision 1\), accepted from a draft by editor@curiouslearning\.org .* · served Open$/),
      expect.stringMatching(/^2\.1\.0 \(revision 1\), written by an AI client by editor@curiouslearning\.org .* · draft, accepted by editor@curiouslearning\.org Open$/),
      expect.stringMatching(/^2\.1\.0 \(revision 1\), adopted from the stored document by editor@curiouslearning\.org .* · superseded Open$/),
    ])
    await userEvent.click(screen.getAllByRole('button', { name: /^Open the version for 2\.1\.0/ })[0] ?? document.body)
    expect(await screen.findByText('An AI client’s draft (draft, discarded by editor@curiouslearning.org): never served to the app. Read only.')).toBeInTheDocument()
  })

  it('opens a version read-only, and prepares a copy from it for editors', async () => {
    const { mock } = render(PREVIEW_SEED_IDS.outdated)
    const prepare = jest.spyOn(mock.api.appContents, 'prepare')
    await switcher()
    await userEvent.click(screen.getByRole('button', { name: 'Show version history' }))
    const list = within(await screen.findByRole('list', { name: 'Content versions' }))
    await userEvent.click(list.getAllByRole('button', { name: /^Open the version for 2\.1\.0/ })[0] ?? document.body)
    const dialog = within(await screen.findByRole('dialog', { name: 'Version for 2.1.0 (revision 1)' }))
    expect(await dialog.findByRole('region', { name: 'Document of this version' })).toHaveTextContent('"Levels"')
    expect(await axe(document.body)).toHaveNoViolations()
    await userEvent.click(dialog.getByRole('button', { name: 'Create version from this' }))
    await waitFor(() => expect(prepare).toHaveBeenCalledWith(APP, PREVIEW_SEED_IDS.outdated, { schemaRevision: 1, fromVersionId: '80000000-0000-4000-8000-000000000102' }))
  })

  it('offers no "Create version from this" on a pending draft: accepting it is the only way it becomes live (Git Issue 120)', async () => {
    render(PREVIEW_SEED_IDS.waiting)
    await switcher()
    await userEvent.click(screen.getByRole('button', { name: 'Show version history' }))
    const list = within(await screen.findByRole('list', { name: 'Content versions' }))
    await userEvent.click(list.getAllByRole('button', { name: /^Open the version for 2\.1\.0/ })[0] ?? document.body)
    const dialog = within(await screen.findByRole('dialog'))
    expect(await dialog.findByText(/^An AI client’s draft \(draft, waiting for review\)/)).toBeInTheDocument()
    expect(dialog.queryByRole('button', { name: 'Create version from this' })).not.toBeInTheDocument()
  })

  it('offers contributors no "Create version from this"', async () => {
    render(PREVIEW_SEED_IDS.outdated, 'contributor')
    await switcher()
    await userEvent.click(screen.getByRole('button', { name: 'Show version history' }))
    const list = within(await screen.findByRole('list', { name: 'Content versions' }))
    await userEvent.click(list.getAllByRole('button', { name: /^Open/ })[0] ?? document.body)
    const dialog = within(await screen.findByRole('dialog'))
    expect(dialog.queryByRole('button', { name: 'Create version from this' })).not.toBeInTheDocument()
  })
})
