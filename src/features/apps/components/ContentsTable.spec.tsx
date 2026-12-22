import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'jest-axe'

import { ApiError, type Role } from '@/shared/api'
import { createMockApi } from '@/shared/api/mock/createMockApi'
import { APP_SEED_IDS, seedWithoutFtmDrafts } from '@/shared/api/mock/seed'
import { PREVIEW_SEED_IDS } from '@/shared/api/mock/seedApps'
import { renderRoute } from '@/test/render'

import { AppDetailPage } from './AppDetailPage'

const FTM = APP_SEED_IDS.ftm
const STARTER = APP_SEED_IDS.ftmEnglishStarter
const STARTER_NAME = 'English – starter levels'
const PREVIEW = PREVIEW_SEED_IDS.app

function render(role: Role = 'user', mock = createMockApi({ signedInAs: role }), url = `/apps/${FTM}`) {
  return renderRoute(<AppDetailPage />, { path: '/apps/:id', url, role, api: mock.api, controls: mock.controls })
}
const contents = async () => within(await screen.findByRole('region', { name: 'Contents' }))
const table = async () => within(await (await contents()).findByRole('table'))
const row = (name: string) => {
  const tr = screen.getByRole('link', { name }).closest('tr')
  if (!tr) throw new Error(`no row for ${name}`)
  return within(tr)
}

/** Feed The Monster without the seeded AI draft and proposed document (Git Issue 120): the specs about its plain list. */
const withoutDrafts = () => createMockApi({ signedInAs: 'user', seed: seedWithoutFtmDrafts() })

async function addContent(mock: ReturnType<typeof createMockApi>, name: string, langCode: string) {
  const starter = await mock.api.appContents.get(FTM, STARTER)
  return mock.api.appContents.create(FTM, { name, langCode, data: starter.data })
}

describe('ContentsTable (spec 008, US4)', () => {
  afterEach(() => jest.restoreAllMocks())

  it('lists the app’s contents with name, language, schema version, update and actions (scenario 1)', async () => {
    render('user', withoutDrafts())
    const list = await table()
    expect(list.getAllByRole('columnheader').map((h) => h.textContent)).toEqual(['Name', 'Language', 'Schema version', 'Updated', 'Actions'])
    const cells = row(STARTER_NAME).getAllByRole('cell')
    expect(cells.slice(0, 3).map((c) => c.textContent)).toEqual([STARTER_NAME, 'English', '2.1.0'])
    expect(cells[3]?.textContent).toMatch(/^2026-09-29 10:00/)
    expect(screen.getByRole('link', { name: STARTER_NAME })).toHaveAttribute('href', `/apps/${FTM}/contents/${STARTER}`)
  })

  it('filters by language into ?lang=, and back to all languages (scenario 2)', async () => {
    const mock = createMockApi({ signedInAs: 'admin' })
    await addContent(mock, 'Swahili starter', 'sw')
    const { router } = render('user', mock)
    await table()
    expect(screen.getByRole('link', { name: 'Swahili starter' })).toBeInTheDocument()
    const filter = (await contents()).getByRole('combobox', { name: 'Filter by language' })
    await waitFor(() => expect(within(filter).getByRole('option', { name: 'Swahili (sw)' })).toBeInTheDocument())
    await userEvent.selectOptions(filter, 'sw')
    await waitFor(() => expect(screen.queryByRole('link', { name: STARTER_NAME })).not.toBeInTheDocument())
    expect(screen.getByRole('link', { name: 'Swahili starter' })).toBeInTheDocument()
    expect(router.state.location.search).toBe('?lang=sw')
    await userEvent.selectOptions(filter, '')
    expect(await screen.findByRole('link', { name: STARTER_NAME })).toBeInTheDocument()
    expect(router.state.location.search).toBe('')
  })

  it('opens filtered from ?lang=, saying when that language has none (scenarios 3, 5)', async () => {
    render('user', withoutDrafts(), `/apps/${FTM}?lang=sw`)
    const region = await contents()
    expect(await region.findByText('No contents in Swahili.')).toBeInTheDocument()
    expect(region.getByRole('combobox', { name: 'Filter by language' })).toHaveValue('sw')
  })

  it('hides retired languages from the filter, but keeps one that ?lang= already names (spec 017)', async () => {
    render('user', undefined, `/apps/${FTM}`)
    const region = await contents()
    const filter = await region.findByRole('combobox', { name: 'Filter by language' })
    expect(within(filter).queryByRole('option', { name: /Bengali/ })).toBeNull()
    expect(within(filter).getByRole('option', { name: /Zulu/ })).toBeInTheDocument()
  })

  it('keeps a retired language as the filter value when ?lang= names it (spec 017, D7)', async () => {
    render('user', undefined, `/apps/${FTM}?lang=bn`)
    const region = await contents()
    expect(await region.findByText('No contents in Bengali.')).toBeInTheDocument()
    const filter = region.getByRole('combobox', { name: 'Filter by language' })
    expect(filter).toHaveValue('bn')
    expect(within(filter).getByRole('option', { name: 'Bengali (bn)' })).toBeInTheDocument()
  })

  it('shows a retired language\'s real name on its contents (spec 017)', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    const starter = await mock.api.appContents.get(FTM, STARTER)
    await mock.api.appContents.create(FTM, { name: 'Bengali pilot', langCode: 'bn', data: starter.data })
    render('user', mock)
    expect(await screen.findByRole('link', { name: 'Bengali pilot' })).toBeInTheDocument()
    expect(row('Bengali pilot').getByText('Bengali')).toBeInTheDocument()
  })

  it('keeps an unknown ?lang= code as an option (edge case)', async () => {
    render('user', undefined, `/apps/${FTM}?lang=xx`)
    const region = await contents()
    expect(await region.findByText('No contents in xx.')).toBeInTheDocument()
    expect(region.getByRole('combobox', { name: 'Filter by language' })).toHaveValue('xx')
    expect(region.getByRole('option', { name: 'xx' })).toBeInTheDocument()
  })

  it('says when the app has no contents (scenario 5)', async () => {
    const mock = withoutDrafts()
    mock.controls.db.appContents = []
    render('user', mock)
    expect(await (await contents()).findByText('No contents yet.')).toBeInTheDocument()
  })

  it('shows the server’s flags as badges and disables Launch when the app would get nothing (spec 013, US6 scenarios 1, 5)', async () => {
    const mock = createMockApi({ signedInAs: 'admin' })
    const ready = await mock.api.appContents.get(PREVIEW, PREVIEW_SEED_IDS.moved, { schemaRevision: 2 })
    await mock.api.appContents.create(PREVIEW, { name: 'Only for 3.0.0', langCode: 'en', data: ready.data, schemaRevision: 2 })
    const open = jest.spyOn(window, 'open').mockImplementation(() => null)
    render('user', mock, `/apps/${PREVIEW}`)
    await table()
    const only = row('Only for 3.0.0')
    expect(only.getByText('Not published: no version for the active schema')).toBeInTheDocument()
    expect(only.getByText('Schema outdated')).toBeInTheDocument()
    const launch = only.getByRole('button', { name: 'Launch Only for 3.0.0' })
    expect(launch).toHaveAttribute('aria-disabled', 'true')
    expect(launch).toHaveAccessibleDescription('It has no version for the active schema version, so the app gets nothing to load.')
    await userEvent.click(launch)
    expect(open).not.toHaveBeenCalled()
    expect(row('English – ready for 3.0.0').queryByText(/outdated|Not published/)).not.toBeInTheDocument()
  })

  it('marks a content with an AI client’s pending draft, and only that one (Git Issue 120)', async () => {
    render('user', undefined, `/apps/${PREVIEW}`)
    await table()
    expect(row('English – waiting for 3.0.0').getByText('Draft waiting for review')).toBeInTheDocument()
    expect(screen.getAllByText('Draft waiting for review')).toHaveLength(1)
  })

  it('shows the sample data’s AI drafts on Feed The Monster: the English starter marked, the Swahili proposal listed (found in the browser)', async () => {
    render()
    await table()
    expect(row(STARTER_NAME).getByText('Draft waiting for review')).toBeInTheDocument()
    const proposed = row('Swahili – proposed by AI')
    expect(proposed.getByText('Proposed by an AI client, waiting for review')).toBeInTheDocument()
    expect(proposed.getByRole('link', { name: 'Swahili – proposed by AI' })).toHaveAttribute('href', `/apps/${FTM}/contents/${APP_SEED_IDS.ftmProposed}?schemaRevision=1&draft=true`)
  })

  it('lists a document an AI client proposed, marked and linked to its draft, without the flags of a content (Git Issue 120)', async () => {
    render('user', undefined, `/apps/${PREVIEW}`)
    await table()
    const proposed = row('English – proposed by AI')
    expect(proposed.getByText('Proposed by an AI client, waiting for review')).toBeInTheDocument()
    expect(proposed.queryByText('Draft waiting for review')).not.toBeInTheDocument()
    expect(proposed.getByRole('link', { name: 'English – proposed by AI' })).toHaveAttribute('href', `/apps/${PREVIEW}/contents/${PREVIEW_SEED_IDS.proposed}?schemaRevision=1&draft=true`)
    expect(proposed.getByRole('link', { name: 'Edit English – proposed by AI' })).toHaveAttribute('href', `/apps/${PREVIEW}/contents/${PREVIEW_SEED_IDS.proposed}?schemaRevision=1&draft=true`)
  })

  it('flags the served version’s outdated references once their schema version is active (US6 scenario 1)', async () => {
    const mock = createMockApi({ signedInAs: 'admin' })
    const ready = await mock.api.appContents.get(PREVIEW, PREVIEW_SEED_IDS.moved, { schemaRevision: 2 })
    await mock.api.appContents.update(PREVIEW, PREVIEW_SEED_IDS.waiting, { data: ready.data, schemaRevision: 2 })
    await mock.api.schemas.activate(PREVIEW, 2)
    render('user', mock, `/apps/${PREVIEW}`)
    await table()
    expect(row('English – outdated letters').getByText('References outdated')).toBeInTheDocument()
    expect(row('English – ready for 3.0.0').queryByText('References outdated')).not.toBeInTheDocument()
  })

  it('marks a legacy content and one edited by the previous release (US6 scenario 1)', async () => {
    render('user', createMockApi({ signedInAs: 'user' }), `/apps/${APP_SEED_IDS.wordGarden}`)
    await table()
    const legacy = row('English – the big tree')
    expect(legacy.getByText('Legacy document')).toBeInTheDocument()
    expect(legacy.getByText('Edited by the previous release')).toBeInTheDocument()
    expect(legacy.getByRole('button', { name: 'Launch English – the big tree' })).not.toHaveAttribute('aria-disabled')
  })

  it('offers editors New content (carrying the filter), Edit and Delete (scenario 6)', async () => {
    render('user', undefined, `/apps/${FTM}?lang=en`)
    const region = await contents()
    await region.findByRole('table')
    expect(region.getByRole('link', { name: 'New content' })).toHaveAttribute('href', `/apps/${FTM}/contents/new?lang=en`)
    expect(row(STARTER_NAME).getByRole('link', { name: `Edit ${STARTER_NAME}` })).toHaveAttribute(
      'href',
      `/apps/${FTM}/contents/${STARTER}`,
    )
    expect(row(STARTER_NAME).getByRole('button', { name: `Delete ${STARTER_NAME}` })).toBeInTheDocument()
  })

  it('offers contributors View only (scenario 6)', async () => {
    render('contributor')
    const region = await contents()
    await region.findByRole('table')
    expect(region.queryByRole('link', { name: 'New content' })).not.toBeInTheDocument()
    expect(row(STARTER_NAME).getByRole('link', { name: `View ${STARTER_NAME}` })).toBeInTheDocument()
    expect(row(STARTER_NAME).queryByRole('button', { name: `Delete ${STARTER_NAME}` })).not.toBeInTheDocument()
    expect(region.getByText('Contributors have read-only access to contents.')).toBeInTheDocument()
  })

  it('deletes a content after confirming; cancelling keeps it (scenario 12)', async () => {
    const mock = withoutDrafts()
    render('user', mock)
    await table()
    await userEvent.click(row(STARTER_NAME).getByRole('button', { name: `Delete ${STARTER_NAME}` }))
    await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Cancel' }))
    expect(screen.getByRole('link', { name: STARTER_NAME })).toBeInTheDocument()
    await userEvent.click(row(STARTER_NAME).getByRole('button', { name: `Delete ${STARTER_NAME}` }))
    const dialog = within(await screen.findByRole('alertdialog', { name: `Delete content "${STARTER_NAME}"?` }))
    await userEvent.click(dialog.getByRole('button', { name: 'Delete' }))
    expect(await (await contents()).findByText('No contents yet.')).toBeInTheDocument()
    expect(mock.controls.db.appContents.filter((c) => c.appId === FTM)).toHaveLength(0)
    expect(await screen.findByText(`Content "${STARTER_NAME}" deleted`)).toBeInTheDocument()
  })

  it('shows a failed deletion’s message and keeps the row', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    jest.spyOn(mock.api.appContents, 'remove').mockRejectedValueOnce(new ApiError('Database unavailable', 500))
    render('user', mock)
    await table()
    await userEvent.click(row(STARTER_NAME).getByRole('button', { name: `Delete ${STARTER_NAME}` }))
    await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Delete' }))
    expect(await (await contents()).findByText('Database unavailable')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: STARTER_NAME })).toBeInTheDocument()
  })

  it('shows a load failure with a retry', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    jest.spyOn(mock.api.appContents, 'list').mockRejectedValueOnce(new ApiError('Database unavailable', 500))
    render('user', mock)
    const region = await contents()
    expect(await region.findByText("Couldn't load the contents: Database unavailable")).toBeInTheDocument()
    await userEvent.click(region.getByRole('button', { name: 'Try again to load the contents' }))
    expect(await region.findByRole('table')).toBeInTheDocument()
  })

  it('shows a deleted language by its code (edge case)', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    jest.spyOn(mock.api.languages, 'list').mockResolvedValue([])
    render('user', mock)
    await table()
    expect(row(STARTER_NAME).getAllByRole('cell')[1]?.textContent).toBe('en')
  })

  it.each<Role>(['admin', 'user', 'contributor'])(
    'launches the app with the content in a new tab without a reference back, for %s (US5 scenario 1)',
    async (role) => {
      const open = jest.spyOn(window, 'open').mockReturnValue(null)
      render(role)
      await table()
      await userEvent.click(row(STARTER_NAME).getByRole('button', { name: `Launch ${STARTER_NAME}` }))
      const publicUrl = `${window.location.origin}/api/public/contents/${STARTER}`
      const expected = `http://localhost:5720/?content=${encodeURIComponent(publicUrl)}`
      expect(open).toHaveBeenCalledWith(expected, '_blank', 'noopener,noreferrer')
    },
  )

  it('keeps the app URL’s query when launching (US5 scenario 2)', async () => {
    const open = jest.spyOn(window, 'open').mockReturnValue(null)
    const mock = createMockApi({ signedInAs: 'admin' })
    await mock.api.apps.update(FTM, { url: 'https://ftm.example.org/play?cr_lang=en' })
    render('user', mock)
    await table()
    await userEvent.click(row(STARTER_NAME).getByRole('button', { name: `Launch ${STARTER_NAME}` }))
    expect(open.mock.calls[0]?.[0]).toMatch(/^https:\/\/ftm\.example\.org\/play\?cr_lang=en&content=/)
  })

  it('launches with the content’s publicUrl as the API gave it, keeping the app URL’s hash (US5 scenario 3)', async () => {
    const open = jest.spyOn(window, 'open').mockReturnValue(null)
    const mock = createMockApi({ signedInAs: 'admin' })
    await mock.api.apps.update(FTM, { url: 'https://ftm.example.org/play?cr_lang=en#start' })
    const [listed] = await mock.api.appContents.list(FTM)
    jest
      .spyOn(mock.api.appContents, 'list')
      .mockResolvedValue(listed ? [{ ...listed, publicUrl: 'https://public.example.org/c/1?x=y' }] : [])
    render('user', mock)
    await table()
    await userEvent.click(row(STARTER_NAME).getByRole('button', { name: `Launch ${STARTER_NAME}` }))
    expect(open.mock.calls[0]?.[0]).toBe(
      `https://ftm.example.org/play?cr_lang=en&content=${encodeURIComponent('https://public.example.org/c/1?x=y')}#start`,
    )
  })

  it('has no axe violations', async () => {
    const { container } = render('user')
    await table()
    expect(await axe(container)).toHaveNoViolations()
  })
})
