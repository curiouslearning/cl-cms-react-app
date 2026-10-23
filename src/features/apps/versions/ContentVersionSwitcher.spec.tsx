import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'jest-axe'

import type { Role } from '@/shared/api'
import { createMockApi } from '@/shared/api/mock/createMockApi'
import { PREVIEW_SEED_IDS } from '@/shared/api/mock/seedApps'
import { renderRoute } from '@/test/render'

import { ContentFormPage } from '../components/ContentFormPage'

const APP = PREVIEW_SEED_IDS.app

jest.setTimeout(30_000)

function render(contentId: string, query = '', role: Role = 'user', mock = createMockApi({ signedInAs: role })) {
  renderRoute(<ContentFormPage />, { path: '/apps/:id/contents/:contentId', url: `/apps/${APP}/contents/${contentId}${query}`, role, api: mock.api, controls: mock.controls })
  return mock
}
const switcher = () => screen.findByRole('combobox', { name: 'Schema version shown' })

describe('ContentVersionSwitcher and the target form (spec 013, US9 scenarios 1, 4; US5 scenario 9)', () => {
  afterEach(() => jest.restoreAllMocks())

  it('lists the content’s live versions, the active one marked and flags shown, and shows the served one first', async () => {
    render(PREVIEW_SEED_IDS.outdated)
    const select = await switcher()
    expect(within(select).getAllByRole('option').map((o) => o.textContent)).toEqual(['3.0.0 (revision 2), references outdated', '2.1.0 (revision 1), active'])
    expect(select).toHaveDisplayValue('2.1.0 (revision 1), active')
    expect(screen.getByText('App: FTM references preview · the form is schema 2.1.0 (revision 1, active)')).toBeInTheDocument()
  })

  it('opens another revision’s version with that revision’s form, and saves to it based on the shown version', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    const version = jest.spyOn(mock.api.schemas, 'version')
    render(PREVIEW_SEED_IDS.moved, '', 'user', mock)
    const update = jest.spyOn(mock.api.appContents, 'update')
    await userEvent.selectOptions(await switcher(), '3.0.0 (revision 2)')
    expect(await screen.findByText('App: FTM references preview · the form is schema 3.0.0 (revision 2)')).toBeInTheDocument()
    // The form is 3.0.0's own authoring schema, not the app's active one.
    expect(version).toHaveBeenCalledWith(APP, 2)
    const shown = await mock.api.appContents.get(APP, PREVIEW_SEED_IDS.moved, { schemaRevision: 2 })
    await userEvent.type(screen.getByLabelText('Name'), '!')
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    await screen.findByText('Content saved')
    expect(update).toHaveBeenCalledWith(APP, PREVIEW_SEED_IDS.moved, { name: 'English – ready for 3.0.0!' })
    expect(shown.version?.schemaRevision).toBe(2)
  })

  it('sends no document for a rename, creating no version (scenario 4)', async () => {
    const mock = render(PREVIEW_SEED_IDS.waiting, '', 'user')
    const before = mock.controls.db.contentVersions.length
    await switcher()
    await userEvent.clear(screen.getByLabelText('Name'))
    await userEvent.type(screen.getByLabelText('Name'), 'Renamed')
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    await screen.findByText('Content saved')
    expect(mock.controls.db.contentVersions).toHaveLength(before)
  })

  it('shows contributors the switcher without "Create version for"', async () => {
    render(PREVIEW_SEED_IDS.waiting, '', 'contributor')
    const options = within(await switcher()).getAllByRole('option').map((o) => o.textContent)
    expect(options).toEqual(['2.1.0 (revision 1), active'])
  })

  it('says when the content has no version for the revision asked for', async () => {
    render(PREVIEW_SEED_IDS.waiting, '?schemaRevision=2')
    expect(await screen.findByText('The content "50000000-0000-4000-8000-000000000003" has no version for revision 2.')).toBeInTheDocument()
  })

  it('has no accessibility violations', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    const { container } = renderRoute(<ContentFormPage />, { path: '/apps/:id/contents/:contentId', url: `/apps/${APP}/contents/${PREVIEW_SEED_IDS.outdated}?schemaRevision=2`, role: 'user', api: mock.api, controls: mock.controls })
    await switcher()
    await waitFor(() => expect(screen.queryByText(/^Loading/)).not.toBeInTheDocument())
    expect(await axe(container)).toHaveNoViolations()
  })
})
