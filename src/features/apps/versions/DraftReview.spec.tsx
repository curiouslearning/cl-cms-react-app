import { cleanup, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'jest-axe'

import { ApiError, type AppContent, type Role } from '@/shared/api'
import { createMockApi } from '@/shared/api/mock/createMockApi'
import { PREVIEW_SEED_IDS } from '@/shared/api/mock/seedApps'
import { renderRoute } from '@/test/render'

import { DraftReview } from './DraftReview'

const APP = PREVIEW_SEED_IDS.app
const CONTENT = PREVIEW_SEED_IDS.waiting
const DRAFT = PREVIEW_SEED_IDS.waitingDraft
const LINE = 'Draft for 2.1.0 (revision 1), written by an AI client with editor@curiouslearning.org’s token. The app is not served it until an editor accepts it.'

jest.setTimeout(30_000)

/** The seeded content with an AI client's pending draft, shown on its live version or on the draft. */
async function render({ draft = true, role = 'user' as Role, change, contentId = CONTENT }: { draft?: boolean; role?: Role; change?: (c: AppContent) => AppContent; contentId?: string } = {}) {
  const mock = createMockApi({ signedInAs: role })
  const app = await mock.api.apps.get(APP)
  const loaded = await mock.api.appContents.get(APP, contentId, draft ? { draft: true } : undefined)
  const content = change ? change(loaded) : loaded
  const props = { onView: jest.fn(), onBack: jest.fn(), onReviewed: jest.fn(), onReload: jest.fn() }
  const view = renderRoute(<DraftReview app={app} content={content} editable={role !== 'contributor'} {...props} />, { role, api: mock.api, controls: mock.controls })
  // The session loads first.
  await waitFor(() => expect(screen.queryByText('Loading…')).not.toBeInTheDocument())
  return { ...props, mock, view }
}

describe('DraftReview: an AI client’s draft, accepted or discarded by a signed-in editor (Git Issue 120)', () => {
  afterEach(() => jest.restoreAllMocks())

  it('notes the pending drafts on the live version, each with "View draft"', async () => {
    const { onView, view } = await render({ draft: false })
    const note = screen.getByRole('note', { name: 'Draft waiting for review' })
    expect(within(note).getByText('Draft waiting for review')).toBeInTheDocument()
    expect(within(note).getByRole('listitem')).toHaveTextContent(LINE)
    await userEvent.click(within(note).getByRole('button', { name: 'View the draft for 2.1.0 (revision 1)' }))
    expect(onView).toHaveBeenCalledWith(1)
    expect(await axe(view.container)).toHaveNoViolations()
  })

  it('shows nothing for a content without drafts', async () => {
    await render({ draft: false, change: (c) => ({ ...c, drafts: [] }) })
    expect(screen.queryByRole('note')).not.toBeInTheDocument()
    expect(screen.queryByRole('region')).not.toBeInTheDocument()
  })

  it('marks a shown draft "Draft, not live" and accepts it for an editor', async () => {
    const { mock, onReviewed, view } = await render()
    const accept = jest.spyOn(mock.api.appContents, 'acceptDraft')
    const banner = screen.getByRole('region', { name: 'Draft, not live' })
    expect(banner).toHaveTextContent('Draft, not live: you are looking at a draft. Read only.')
    expect(banner).toHaveTextContent(LINE)
    expect(await axe(view.container)).toHaveNoViolations()
    await userEvent.click(within(banner).getByRole('button', { name: 'Accept draft' }))
    expect(await screen.findByText('Draft accepted: it is now the live version')).toBeInTheDocument()
    expect(accept).toHaveBeenCalledWith(APP, CONTENT, DRAFT)
    expect(onReviewed).toHaveBeenCalledWith(1)
  })

  it('discards a draft only after the confirmation; Cancel changes nothing', async () => {
    const { mock, onReviewed } = await render()
    const discard = jest.spyOn(mock.api.appContents, 'discardDraft')
    await userEvent.click(screen.getByRole('button', { name: 'Discard draft' }))
    const dialog = await screen.findByRole('alertdialog', { name: 'Discard this draft?' })
    // The whole page with the confirmation open (review): the dialog and what it leaves behind it.
    expect(await axe(document.body)).toHaveNoViolations()
    await userEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }))
    expect(discard).not.toHaveBeenCalled()
    await userEvent.click(screen.getByRole('button', { name: 'Discard draft' }))
    await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Discard draft' }))
    expect(await screen.findByText('Draft discarded')).toBeInTheDocument()
    expect(discard).toHaveBeenCalledWith(APP, CONTENT, DRAFT)
    expect(onReviewed).toHaveBeenCalledWith()
  })

  it('lets the banner and the note wrap at any width: long emails and versions break instead of overflowing (review)', async () => {
    await render()
    expect(screen.getByRole('region', { name: 'Draft, not live' })).toHaveStyle({ overflowWrap: 'anywhere', minWidth: '0' })
    cleanup()
    await render({ draft: false })
    expect(screen.getByRole('note', { name: 'Draft waiting for review' })).toHaveStyle({ overflowWrap: 'anywhere', minWidth: '0' })
  })

  it('goes back to the live version', async () => {
    const { onBack } = await render()
    await userEvent.click(screen.getByRole('button', { name: 'Back to the live version' }))
    expect(onBack).toHaveBeenCalled()
  })

  it('offers a contributor no review, and a draft without a live version no way back', async () => {
    await render({ role: 'contributor', change: (c) => ({ ...c, versions: [] }) })
    expect(screen.getByText('An editor accepts or discards drafts.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Accept draft' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Discard draft' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Back to the live version' })).not.toBeInTheDocument()
  })

  it('lists the problems of a refused accept (422) and offers "Reload" for a draft no longer waiting (409)', async () => {
    const { mock, onReviewed, onReload } = await render()
    const accept = jest.spyOn(mock.api.appContents, 'acceptDraft')
    accept.mockRejectedValueOnce(new ApiError('Content does not match (1 problem)', 422, { code: 'CONTENT_INVALID', issues: [{ path: '/Levels', message: 'is required' }] }))
    await userEvent.click(screen.getByRole('button', { name: 'Accept draft' }))
    expect(await screen.findByText('The draft can’t be accepted: Content does not match (1 problem)')).toBeInTheDocument()
    accept.mockRejectedValueOnce(new ApiError('Content version is not a pending draft', 409, { code: 'CONFLICT' }))
    await userEvent.click(screen.getByRole('button', { name: 'Accept draft' }))
    expect(await screen.findByText('This draft is no longer waiting for review: someone reviewed it, or a newer draft replaced it.')).toBeInTheDocument()
    expect(onReviewed).not.toHaveBeenCalled()
    await userEvent.click(screen.getByRole('button', { name: 'Reload' }))
    // Its own callback (second review): the page loads the same address again, not a review's.
    expect(onReload).toHaveBeenCalled()
    expect(onReviewed).not.toHaveBeenCalled()
  })

  it('says why a proposed document can’t be accepted once a person’s document took its name, and to discard it (review)', async () => {
    const { mock, onReviewed } = await render({ contentId: PREVIEW_SEED_IDS.proposed })
    const proposal = await mock.api.appContents.get(APP, PREVIEW_SEED_IDS.proposed, { draft: true })
    // A proposal never blocks a person: someone created a document with its name meanwhile.
    await mock.api.appContents.create(APP, { name: proposal.name, langCode: proposal.langCode, data: proposal.data, schemaRevision: 1 })
    await userEvent.click(screen.getByRole('button', { name: 'Accept draft' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'This proposed document can’t be accepted: another document in this language is now named “English – proposed by AI”. Discard this proposal.',
    )
    expect(screen.queryByRole('button', { name: 'Reload' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Discard draft' })).toBeInTheDocument()
    expect(onReviewed).not.toHaveBeenCalled()
  })
})
