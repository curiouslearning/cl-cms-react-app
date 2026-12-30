import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'jest-axe'

import { ApiError, type ReviewAssignment } from '@/shared/api'
import { createMockApi } from '@/shared/api/mock/createMockApi'
import { SEED_NOW, seedIds } from '@/shared/api/mock/seed'
import { UnsavedChangesProvider } from '@/shared/ui/unsaved-changes'
import { renderSection } from '@/test/renderSection'

import { AssignmentPage } from './AssignmentPage'

const ROUTES = [{ path: '/review-assignments/:id', element: <AssignmentPage /> }]
/** As in the signed-in shell, which asks before unsaved answers are left. */
const GUARDED = [{ path: '/review-assignments/:id', element: <UnsavedChangesProvider><AssignmentPage /></UnsavedChangesProvider> }]
const ADMIN = '00000000-0000-4000-8000-000000000001'
const EDITOR = '00000000-0000-4000-8000-000000000003'
const audio = () => new File([new Uint8Array([1, 2, 3])], 'a.mp3', { type: 'audio/mpeg' })

/** A promise the test settles itself, to act while a request is on its way. */
function deferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (reason: Error) => void
  const promise = new Promise<T>((done, fail) => {
    resolve = done
    reject = fail
  })
  return { promise, resolve, reject }
}

/** The editor's assignment of the letters a (with a recording) and b, opened as `role`. */
async function open({
  role = 'user',
  before,
  routes = ROUTES,
}: {
  readonly role?: 'admin' | 'user' | 'contributor'
  readonly before?: (mock: ReturnType<typeof createMockApi>, id: string) => Promise<unknown>
  readonly routes?: typeof ROUTES
} = {}) {
  const mock = createMockApi({ signedInAs: 'admin', now: () => new Date(SEED_NOW) })
  await mock.api.graphemes.uploadSoundAudio(seedIds.grapheme('a'), seedIds.sound('a'), audio())
  const { assignment } = await mock.api.reviewAssignments.create({
    language: 'en',
    selection: { type: 'grapheme', from: 1, to: 2 },
    checklist: 'text-audio',
    reviewerId: EDITOR,
    dueOn: '2026-10-15',
    title: 'Letters round 1',
  })
  await before?.(mock, assignment.id)
  mock.controls.signInAs(role)
  const view = renderSection(routes, { url: `/review-assignments/${assignment.id}`, role, mock })
  await screen.findByRole('heading', { level: 2, name: 'Letters round 1' })
  return { ...view, mock, id: assignment.id }
}

const items = () => within(screen.getByRole('navigation', { name: 'Items' }))
const checkOf = async (question: RegExp) => within(await screen.findByRole('group', { name: question }))
const save = () => userEvent.click(screen.getByRole('button', { name: 'Save and next' }))

describe('AssignmentPage: answering (Git Issue 62, US2)', () => {
  it('asks about the text and the recording, saves both and opens the next item', async () => {
    const { container, mock, id } = await open()
    const recording = await checkOf(/Is the recording/)
    expect(screen.getByRole('radiogroup', { name: /letter/ })).toBeInTheDocument()
    expect(screen.getByRole('radiogroup', { name: /Is the recording/ })).toBeInTheDocument()
    expect(container.querySelector('audio')).toHaveAttribute('aria-label', expect.stringMatching(/^Recording of a/))
    expect(await axe(container)).toHaveNoViolations()
    await userEvent.click((await checkOf(/letter/)).getByRole('radio', { name: 'Yes' }))
    expect(items().getByRole('button', { name: /^a/ })).toHaveTextContent('Not saved')
    await userEvent.click(recording.getByRole('radio', { name: 'Problem' }))
    await userEvent.type(recording.getByLabelText('Comment'), 'Too quiet')
    await save()
    await waitFor(() => expect(screen.getByRole('heading', { level: 3, name: 'b' })).toHaveFocus())
    expect(screen.getByText('1 of 2 done, 1 with a problem')).toBeInTheDocument()
    expect(items().getByRole('button', { name: /^a/ })).toHaveTextContent('Problem')
    await expect(mock.api.reviewAssignments.get(id)).resolves.toMatchObject({ items: [{ checks: [{ verdict: 'ok' }, { verdict: 'problem', comment: 'Too quiet' }] }, {}] })
    await expect(mock.api.library.asset(seedIds.grapheme('a'))).resolves.toMatchObject({ review: { state: 'nativeReviewed' } })
  })

  it('needs an answer, and a comment for a problem or a skip', async () => {
    const { mock } = await open()
    const answer = jest.spyOn(mock.api.reviewAssignments, 'answer')
    const text = await checkOf(/letter/)
    const recording = await checkOf(/Is the recording/)
    await save()
    expect(text.getByText('Choose an answer')).toBeInTheDocument()
    expect(recording.getByText('Choose an answer')).toBeInTheDocument()
    await userEvent.click(text.getByRole('radio', { name: 'Problem' }))
    await save()
    expect(text.getByLabelText('Comment')).toHaveAccessibleDescription('Say what the problem is')
    expect(text.getByLabelText('Comment')).toHaveFocus()
    expect(recording.queryByText('Choose an answer')).not.toBeInTheDocument()
    await userEvent.click(text.getByRole('radio', { name: "I can't check this" }))
    await userEvent.type(recording.getByLabelText('Comment (optional)'), 'Too quiet')
    await save()
    expect(text.getByLabelText('Comment')).toHaveAccessibleDescription("Say why you can't check it")
    // A comment without an answer is not lost silently.
    expect(recording.getByText('Choose an answer')).toBeInTheDocument()
    expect(answer).not.toHaveBeenCalled()
  })

  it('saves an item answered in part, which comes round again until the rest is answered', async () => {
    const { mock, id, router } = await open()
    await userEvent.click((await checkOf(/letter/)).getByRole('radio', { name: 'Yes' }))
    await save()
    await waitFor(() => expect(screen.getByRole('heading', { level: 3, name: 'b' })).toHaveFocus())
    expect(items().getByRole('button', { name: /^a/ })).toHaveTextContent('Part done')
    expect(screen.getByText('0 of 2 done')).toBeInTheDocument()
    await expect(mock.api.reviewAssignments.get(id)).resolves.toMatchObject({ items: [{ checks: [{ verdict: 'ok' }, { verdict: null }] }, {}] })
    await userEvent.click((await checkOf(/letter/)).getByRole('radio', { name: 'Yes' }))
    await save()
    await waitFor(() => expect(screen.getByRole('heading', { level: 3, name: 'a' })).toHaveFocus())
    // Another day.
    await act(() => router.navigate('/elsewhere'))
    await act(() => router.navigate(`/review-assignments/${id}`))
    expect((await checkOf(/letter/)).getByRole('radio', { name: 'Yes' })).toBeChecked()
    const recording = await checkOf(/Is the recording/)
    await userEvent.click(recording.getByRole('radio', { name: 'Yes' }))
    await save()
    expect(await screen.findByText('Saved. No item is left to check.')).toBeInTheDocument()
    expect(screen.getByText('2 of 2 done')).toBeInTheDocument()
  })

  it('stays on the only item left when it is saved in part, and says so', async () => {
    await open()
    await userEvent.click(items().getByRole('button', { name: /^b/ }))
    await userEvent.click((await checkOf(/letter/)).getByRole('radio', { name: 'Yes' }))
    await save()
    await screen.findByRole('heading', { level: 3, name: 'a' })
    await userEvent.click((await checkOf(/letter/)).getByRole('radio', { name: 'Yes' }))
    await save()
    expect(await screen.findByText('Saved. The rest of this item is still to answer.')).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 3, name: 'a' })).toBeInTheDocument()
    expect(screen.queryByText('Choose an answer')).not.toBeInTheDocument()
    expect(screen.getByText('1 of 2 done')).toBeInTheDocument()
  })

  it('no longer offers skipping once a status was set, and keeps what is written when another item is opened', async () => {
    await open()
    await userEvent.click(items().getByRole('button', { name: /^b/ }))
    const text = await checkOf(/letter/)
    await userEvent.click(text.getByRole('radio', { name: 'Yes' }))
    await save()
    await screen.findByRole('heading', { level: 3, name: 'a' })
    await userEvent.type((await checkOf(/letter/)).getByLabelText('Comment (optional)'), 'Half')
    await userEvent.click(items().getByRole('button', { name: /^b/ }))
    expect((await checkOf(/letter/)).getByRole('radio', { name: "I can't check this" })).toBeDisabled()
    await userEvent.click(items().getByRole('button', { name: /^a/ }))
    expect((await checkOf(/letter/)).getByLabelText('Comment (optional)')).toHaveValue('Half')
  })

  it('loads an item that changed again, keeps the comment and asks for the answer again', async () => {
    const { mock } = await open()
    const recording = await checkOf(/Is the recording/)
    await userEvent.click((await checkOf(/letter/)).getByRole('radio', { name: 'Yes' }))
    await userEvent.click(recording.getByRole('radio', { name: 'Problem' }))
    await userEvent.type(recording.getByLabelText('Comment'), 'Too quiet')
    await mock.api.graphemes.uploadSoundAudio(seedIds.grapheme('a'), seedIds.sound('a'), audio())
    await save()
    expect(await screen.findByText(/This item changed after you opened it. It was loaded again/)).toBeInTheDocument()
    expect(screen.getByText(/Your comment is kept/)).toBeInTheDocument()
    const again = await checkOf(/Is the recording/)
    expect(again.getByRole('radio', { name: 'Problem' })).not.toBeChecked()
    expect(again.getByLabelText('Comment (optional)')).toHaveValue('Too quiet')
    await userEvent.click(again.getByRole('radio', { name: 'Yes' }))
    await userEvent.click((await checkOf(/letter/)).getByRole('radio', { name: 'Yes' }))
    await save()
    expect(await screen.findByRole('heading', { level: 3, name: 'b' })).toBeInTheDocument()
  })

  it('shows what was written when the assignment was cancelled meanwhile', async () => {
    const { mock, id } = await open()
    await userEvent.click(items().getByRole('button', { name: /^b/ }))
    const text = await checkOf(/letter/)
    await userEvent.click(text.getByRole('radio', { name: 'Problem' }))
    await userEvent.type(text.getByLabelText('Comment'), 'Rare letter')
    await mock.api.reviewAssignments.update(id, { cancelled: true })
    await save()
    expect(await screen.findByText(/It was cancelled, so it takes no more answers/)).toBeInTheDocument()
    expect(screen.getByText(/Couldn't save the answer/)).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 2, name: 'Letters round 1' })).toHaveFocus()
    expect(screen.getByText('Not saved: Problem. Rare letter')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Save and next' })).not.toBeInTheDocument()
  })

  it('lets a deleted item only be skipped, and says when nothing is left', async () => {
    await open({
      before: async ({ api }, id) => {
        await api.reviewAssignments.update(id, { reviewerId: ADMIN })
        const { checks, contentMarker, recordings } = await api.reviewAssignments.item(id, seedIds.grapheme('a'))
        for (const check of checks) {
          await api.reviewAssignments.answer(id, check.id, {
            verdict: 'ok',
            contentMarker: contentMarker ?? '',
            ...(check.subject === 'recording' ? { audioVersionId: recordings[0]?.audioVersionId ?? '' } : {}),
          })
        }
        await api.reviewAssignments.update(id, { reviewerId: EDITOR })
        const item = api.reviewAssignments.item
        jest.spyOn(api.reviewAssignments, 'item').mockImplementation(async (...args) => ({ ...(await item(...args)), deleted: true, contentMarker: null }))
      },
    })
    expect(await screen.findByText('This item was deleted from the library.')).toBeInTheDocument()
    const text = await checkOf(/letter/)
    expect(text.getByRole('radio', { name: 'Yes' })).toBeDisabled()
    await userEvent.click(text.getByRole('radio', { name: "I can't check this" }))
    await userEvent.type(text.getByLabelText('Comment'), 'Gone')
    await save()
    expect(await screen.findByText('Saved. No item is left to check.')).toBeInTheDocument()
    expect(screen.getByText('2 of 2 done')).toBeInTheDocument()
  })
})

describe('AssignmentPage: answers not saved (Git Issue 62, US2)', () => {
  beforeEach(() => window.history.replaceState(null, '', '/'))
  const all = () => screen.getByRole('link', { name: 'All review assignments' })

  it('asks before the way back to the list discards them', async () => {
    const { router } = await open({ routes: GUARDED })
    await userEvent.click((await checkOf(/letter/)).getByRole('radio', { name: 'Yes' }))
    await userEvent.click(all())
    const dialog = await screen.findByRole('alertdialog', { name: 'Discard your changes?' })
    expect(dialog).toHaveTextContent('The answers you have not saved will be lost.')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())
    expect((await checkOf(/letter/)).getByRole('radio', { name: 'Yes' })).toBeChecked()
    await userEvent.click(all())
    await userEvent.click(await screen.findByRole('button', { name: 'Discard' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/review-assignments'))
  })

  it('leaves a click for a new tab to the browser, and asks nothing when there is nothing to lose', async () => {
    const { router } = await open({ routes: GUARDED })
    const yes = (await checkOf(/letter/)).getByRole('radio', { name: 'Yes' })
    await userEvent.click(yes)
    let prevented: boolean | undefined
    // Seen after React's handlers; then cancelled, as jsdom cannot open a new tab.
    const record = (event: Event) => {
      prevented = event.defaultPrevented
      event.preventDefault()
    }
    window.addEventListener('click', record)
    fireEvent.click(all(), { metaKey: true })
    window.removeEventListener('click', record)
    expect(prevented).toBe(false)
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    await userEvent.click((await checkOf(/Is the recording/)).getByRole('radio', { name: 'Yes' }))
    await save()
    await screen.findByRole('heading', { level: 3, name: 'b' })
    await userEvent.click(all())
    await waitFor(() => expect(router.state.location.pathname).toBe('/review-assignments'))
  })
})

describe('AssignmentPage: while an answer is saved (Git Issue 62, US2)', () => {
  /** Opens "b", answers Problem with a comment, and submits; the request is the test's to settle. */
  async function saving() {
    const view = await open()
    await userEvent.click(items().getByRole('button', { name: /^b/ }))
    const text = await checkOf(/letter/)
    await userEvent.click(text.getByRole('radio', { name: 'Problem' }))
    await userEvent.type(text.getByLabelText('Comment'), 'Rare')
    const request = deferred<ReviewAssignment>()
    const answer = jest.spyOn(view.mock.api.reviewAssignments, 'answer').mockReturnValueOnce(request.promise)
    await save()
    expect(screen.getByRole('button', { name: 'Saving…' })).toBeInTheDocument()
    return { ...view, text, request, answer }
  }

  it('takes no typing and no other answer, so nothing written is lost', async () => {
    const { text, request } = await saving()
    const comment = text.getByLabelText('Comment')
    expect(comment).toHaveAttribute('readonly')
    await userEvent.type(comment, ' letter')
    await userEvent.click(text.getByRole('radio', { name: 'Yes' }))
    expect(text.getByRole('radio', { name: 'Problem' })).toBeChecked()
    expect(comment).toHaveValue('Rare')
    request.reject(new ApiError('Boom', 500))
    expect(await screen.findByText("Couldn't save the answer: Boom")).toBeInTheDocument()
    await userEvent.type(comment, ' letter')
    expect(comment).toHaveValue('Rare letter')
  })

  it('opens no other item meanwhile, so the answer is sent once and its refusal is seen', async () => {
    const { request, answer } = await saving()
    const other = items().getByRole('button', { name: /^a/ })
    expect(other).toHaveAttribute('aria-disabled', 'true')
    await userEvent.click(other)
    expect(screen.getByRole('heading', { level: 3, name: 'b' })).toBeInTheDocument()
    request.reject(new ApiError('Boom', 500))
    expect(await screen.findByText("Couldn't save the answer: Boom")).toBeInTheDocument()
    expect(answer).toHaveBeenCalledTimes(1)
    await userEvent.click(other)
    expect(await screen.findByRole('heading', { level: 3, name: 'a' })).toBeInTheDocument()
  })

  it('sends one request when the form is submitted twice', async () => {
    const { answer, request } = await saving()
    const form = screen.getByRole('form', { name: 'Checks of b' })
    fireEvent.submit(form)
    fireEvent.submit(form)
    request.reject(new ApiError('Boom', 500))
    await screen.findByText("Couldn't save the answer: Boom")
    expect(answer).toHaveBeenCalledTimes(1)
  })

  it('sends only the answers that changed', async () => {
    const { mock } = await open()
    await userEvent.click((await checkOf(/letter/)).getByRole('radio', { name: 'Yes' }))
    await userEvent.click((await checkOf(/Is the recording/)).getByRole('radio', { name: 'Yes' }))
    await save()
    await screen.findByRole('heading', { level: 3, name: 'b' })
    await userEvent.click(items().getByRole('button', { name: /^a/ }))
    const recording = await checkOf(/Is the recording/)
    await userEvent.click(recording.getByRole('radio', { name: 'Problem' }))
    await userEvent.type(recording.getByLabelText('Comment'), 'Noisy')
    const answer = jest.spyOn(mock.api.reviewAssignments, 'answer')
    await save()
    await screen.findByRole('heading', { level: 3, name: 'b' })
    expect(answer.mock.calls.map(([, , sent]) => sent)).toEqual([expect.objectContaining({ verdict: 'problem', comment: 'Noisy' })])
  })
})

describe('AssignmentPage: a check that takes no answer any more (Git Issue 62, US2)', () => {
  /** "a" with its text check open and its recording answered, by the reader. */
  const recordingAnswered = async ({ api }: ReturnType<typeof createMockApi>, id: string) => {
    await api.reviewAssignments.update(id, { reviewerId: ADMIN })
    const { checks, contentMarker, recordings } = await api.reviewAssignments.item(id, seedIds.grapheme('a'))
    await api.reviewAssignments.answer(id, checks[1]?.id ?? '', { verdict: 'ok', comment: 'Clear', contentMarker: contentMarker ?? '', audioVersionId: recordings[0]?.audioVersionId ?? '' })
    await api.reviewAssignments.update(id, { reviewerId: EDITOR })
  }

  it('does not stop the other checks once its recording is removed, and shows the comment that was not saved', async () => {
    const { mock } = await open({ before: recordingAnswered })
    const recording = await checkOf(/Is the recording/)
    await userEvent.type(recording.getByLabelText('Comment (optional)'), ' and loud')
    await userEvent.click((await checkOf(/letter/)).getByRole('radio', { name: 'Yes' }))
    await mock.api.graphemes.removeSoundAudio(seedIds.grapheme('a'), seedIds.sound('a'))
    await save()
    expect(await screen.findByText(/This item changed after you opened it/)).toBeInTheDocument()
    expect(screen.getByText('This recording was removed.')).toBeInTheDocument()
    expect(screen.queryByRole('group', { name: /Is the recording/ })).not.toBeInTheDocument()
    expect(screen.getByText('Clear')).toBeInTheDocument()
    expect(screen.getByText('Not saved: Clear and loud')).toBeInTheDocument()
    const text = await checkOf(/letter/)
    expect(text.getByRole('radio', { name: 'Yes' })).toBeChecked()
    await save()
    expect(await screen.findByRole('heading', { level: 3, name: 'b' })).toBeInTheDocument()
  })

  it('discards what was not saved, so nothing is left to lose', async () => {
    const { container, mock, router } = await open({ before: recordingAnswered, routes: [...GUARDED, { path: '/review-assignments', element: <p>All of them</p> }] })
    await userEvent.type((await checkOf(/Is the recording/)).getByLabelText('Comment (optional)'), ' and loud')
    await userEvent.click((await checkOf(/letter/)).getByRole('radio', { name: 'Yes' }))
    await mock.api.graphemes.removeSoundAudio(seedIds.grapheme('a'), seedIds.sound('a'))
    await save()
    await screen.findByText('Not saved: Clear and loud')
    expect(await axe(container)).toHaveNoViolations()
    await save()
    await screen.findByRole('heading', { level: 3, name: 'b' })
    await userEvent.click(items().getByRole('button', { name: /^a/ }))
    expect(items().getByRole('button', { name: /^a/ })).toHaveTextContent('Not saved')
    await userEvent.click(await screen.findByRole('button', { name: /^Discard what is not saved: Is the recording/ }))
    expect(screen.getByRole('heading', { level: 4, name: /Is the recording/ })).toHaveFocus()
    expect(screen.queryByText(/^Not saved/)).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^Discard/ })).not.toBeInTheDocument()
    expect(screen.getByText('Clear')).toBeInTheDocument()
    expect(items().getByRole('button', { name: /^a/ })).toHaveTextContent('Done')
    await userEvent.click(screen.getByRole('link', { name: 'All review assignments' }))
    expect(await screen.findByText('All of them')).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/review-assignments')
  })
})

describe('AssignmentPage: an item that changed (Git Issue 62, US2)', () => {
  it('speaks of no comment when none was written, and shows the item as it is now in the list too', async () => {
    const { mock } = await open()
    await userEvent.click(items().getByRole('button', { name: /^b/ }))
    await userEvent.click((await checkOf(/letter/)).getByRole('radio', { name: 'Yes' }))
    await mock.api.graphemes.update(seedIds.grapheme('b'), { text: 'ḅ' })
    await save()
    expect(await screen.findByText('This item changed after you opened it. It was loaded again: look at it and answer again.')).toBeInTheDocument()
    expect(items().getByRole('button', { name: /^ḅ/ })).toHaveTextContent('To do')
  })

  it('clears an answer not saved when the item changed while another one was open, and says so', async () => {
    const { mock } = await open()
    await userEvent.click((await checkOf(/letter/)).getByRole('radio', { name: 'Yes' }))
    const recording = await checkOf(/Is the recording/)
    await userEvent.click(recording.getByRole('radio', { name: 'Yes' }))
    await userEvent.type(recording.getByLabelText('Comment (optional)'), 'Loud')
    await userEvent.click(items().getByRole('button', { name: /^b/ }))
    await screen.findByRole('heading', { level: 3, name: 'b' })
    await mock.api.graphemes.update(seedIds.grapheme('a'), { text: 'ạ' })
    await userEvent.click(items().getByRole('button', { name: /^a/ }))
    expect(await screen.findByText('This item changed after you answered it, so your answer was cleared: look at it and answer again. Your comment is kept.')).toBeInTheDocument()
    expect((await checkOf(/letter/)).getByRole('radio', { name: 'Yes' })).not.toBeChecked()
    const again = await checkOf(/Is the recording/)
    expect(again.getByRole('radio', { name: 'Yes' })).not.toBeChecked()
    expect(again.getByLabelText('Comment (optional)')).toHaveValue('Loud')
    expect(items().getByRole('button', { name: /^ạ/ })).toHaveTextContent('Not saved')
    await userEvent.click(again.getByRole('radio', { name: 'Yes' }))
    await userEvent.click(items().getByRole('button', { name: /^b/ }))
    await userEvent.click(items().getByRole('button', { name: /^ạ/ }))
    expect((await checkOf(/Is the recording/)).getByRole('radio', { name: 'Yes' })).toBeChecked()
  })

  it('clears only the answer about a recording that was replaced meanwhile', async () => {
    const { mock } = await open()
    await userEvent.click((await checkOf(/letter/)).getByRole('radio', { name: 'Yes' }))
    await userEvent.click((await checkOf(/Is the recording/)).getByRole('radio', { name: 'Yes' }))
    await userEvent.click(items().getByRole('button', { name: /^b/ }))
    await screen.findByRole('heading', { level: 3, name: 'b' })
    await mock.api.graphemes.uploadSoundAudio(seedIds.grapheme('a'), seedIds.sound('a'), audio())
    await userEvent.click(items().getByRole('button', { name: /^a/ }))
    expect(await screen.findByText('This item changed after you answered it, so your answer was cleared: look at it and answer again.')).toBeInTheDocument()
    expect((await checkOf(/letter/)).getByRole('radio', { name: 'Yes' })).toBeChecked()
    expect((await checkOf(/Is the recording/)).getByRole('radio', { name: 'Yes' })).not.toBeChecked()
  })

  it('sends a check that is answered again, also with the answer it had', async () => {
    const { mock, id } = await open({
      before: async ({ api, controls }, assignmentId) => {
        const { checks, contentMarker } = await api.reviewAssignments.item(assignmentId, seedIds.grapheme('b'))
        controls.signInAs('user')
        await api.reviewAssignments.answer(assignmentId, checks[0]?.id ?? '', { verdict: 'ok', contentMarker: contentMarker ?? '' })
      },
    })
    await userEvent.click(items().getByRole('button', { name: /^b/ }))
    const text = await checkOf(/letter/)
    await userEvent.click(text.getByRole('radio', { name: 'Problem' }))
    await userEvent.type(text.getByLabelText('Comment'), 'x')
    await mock.api.graphemes.update(seedIds.grapheme('b'), { text: 'ḅ' })
    await save()
    await screen.findByText(/This item changed after you opened it/)
    const again = await checkOf(/letter/)
    await userEvent.clear(again.getByLabelText(/^Comment/))
    await userEvent.click(again.getByRole('radio', { name: 'Yes' }))
    expect(items().getByRole('button', { name: /^ḅ/ })).toHaveTextContent('Not saved')
    const answer = jest.spyOn(mock.api.reviewAssignments, 'answer')
    await save()
    expect(await screen.findByRole('heading', { level: 3, name: 'a' })).toBeInTheDocument()
    expect(answer).toHaveBeenCalledWith(id, expect.any(String), expect.objectContaining({ verdict: 'ok' }))
    await expect(mock.api.library.asset(seedIds.grapheme('b'))).resolves.toMatchObject({ review: { state: 'nativeReviewed', changedSince: false } })
  })
})

describe('AssignmentPage: an item that changed since its last review (Git Issue 62, slice 2)', () => {
  const LINE = 'This item changed since its last review. Check it as it is now.'
  /** The letter a and its recording were reviewed, then the letter changed. */
  const change = async ({ api }: ReturnType<typeof createMockApi>) => {
    const id = seedIds.grapheme('a')
    const [version] = await api.library.audioVersions(id)
    await api.library.addReview(id, { state: 'nativeReviewed' })
    await api.library.addRecordingReview(version?.id ?? '', { state: 'nativeReviewed' })
    await api.graphemes.update(id, { text: 'ạ' })
  }

  it('says so until the text and the recording are answered', async () => {
    const { container, mock } = await open({ before: change })
    expect(await screen.findByText(LINE)).toBeInTheDocument()
    expect(await axe(container)).toHaveNoViolations()
    await userEvent.click((await checkOf(/letter/)).getByRole('radio', { name: 'Yes' }))
    await userEvent.click((await checkOf(/Is the recording/)).getByRole('radio', { name: 'Yes' }))
    // The second answer is refused, so the item stays: only the text was reviewed again.
    const { answer } = mock.api.reviewAssignments
    const send = jest.spyOn(mock.api.reviewAssignments, 'answer').mockImplementationOnce(answer).mockRejectedValueOnce(new ApiError('Boom', 500))
    await save()
    await screen.findByText("Couldn't save the answer: Boom")
    expect(screen.getByText(LINE)).toBeInTheDocument()
    await save()
    await screen.findByRole('heading', { level: 3, name: 'b' })
    expect(send).toHaveBeenCalledTimes(3)
    expect(screen.queryByText(LINE)).not.toBeInTheDocument()
    await userEvent.click(items().getByRole('button', { name: /^ạ/ }))
    await checkOf(/letter/)
    expect(screen.queryByText(LINE)).not.toBeInTheDocument()
  })

  /** The first `count` checks of the letter a were answered here, then the letter changed. */
  const answered = (count: number) => async ({ api }: ReturnType<typeof createMockApi>, id: string) => {
    await api.reviewAssignments.update(id, { reviewerId: ADMIN })
    const { checks, contentMarker, recordings } = await api.reviewAssignments.item(id, seedIds.grapheme('a'))
    for (const check of checks.slice(0, count)) {
      await api.reviewAssignments.answer(id, check.id, {
        verdict: 'ok',
        comment: 'Clear',
        contentMarker: contentMarker ?? '',
        ...(check.subject === 'recording' ? { audioVersionId: recordings[0]?.audioVersionId ?? '' } : {}),
      })
    }
    await api.reviewAssignments.update(id, { reviewerId: EDITOR })
    await api.graphemes.update(seedIds.grapheme('a'), { text: 'ạ' })
  }

  const UNCOVERED = 'This item changed since its last review in a way this checklist does not ask about. It stays marked as changed for a review that does.'

  it.each([
    ['audio', /Is the recording/],
    ['text', /letter/],
  ] as const)('says with the checklist "%s" what it cannot clear, once the rest is answered', async (checklist, question) => {
    const mock = createMockApi({ signedInAs: 'user', now: () => new Date(SEED_NOW) })
    await mock.api.graphemes.uploadSoundAudio(seedIds.grapheme('a'), seedIds.sound('a'), audio())
    await change(mock)
    const { assignment } = await mock.api.reviewAssignments.create({ language: 'en', selection: { type: 'grapheme', from: 1, to: 1 }, checklist, reviewerId: EDITOR, dueOn: '2026-10-15' })
    renderSection(ROUTES, { url: `/review-assignments/${assignment.id}`, role: 'user', mock })
    const check = await checkOf(question)
    expect(screen.getByText(LINE)).toBeInTheDocument()
    await userEvent.click(check.getByRole('radio', { name: 'Yes' }))
    await save()
    expect(await screen.findByText(UNCOVERED)).toBeInTheDocument()
    expect(screen.queryByText(LINE)).not.toBeInTheDocument()
  })

  it('does not pass an answered item that changed when nothing is chosen, nor call it finished with a part of it', async () => {
    const { mock } = await open({ before: answered(2) })
    const send = jest.spyOn(mock.api.reviewAssignments, 'answer')
    // "b" is the only one with work left by the list.
    await userEvent.click((await checkOf(/letter/)).getByRole('radio', { name: 'Yes' }))
    await save()
    await screen.findByText('Saved. 1 item changed since its review.')
    await userEvent.click(items().getByRole('button', { name: /^ạ/ }))
    const [text, recording] = [await checkOf(/letter/), await checkOf(/Is the recording/)]
    await save()
    expect(text.getByText('Choose an answer')).toBeInTheDocument()
    expect(recording.getByText('Choose an answer')).toBeInTheDocument()
    expect(send).toHaveBeenCalledTimes(1)
    await userEvent.click(text.getByRole('radio', { name: 'Yes' }))
    await save()
    expect(await screen.findByText('Saved. The rest of this item is still to answer.')).toBeInTheDocument()
    await userEvent.click(recording.getByRole('radio', { name: 'Yes' }))
    await save()
    await waitFor(() => expect(screen.queryByText(LINE)).not.toBeInTheDocument())
    expect(send).toHaveBeenCalledTimes(3)
  })

  it('claims nothing about the items when it cannot read which ones changed', async () => {
    const { mock } = await open({ before: answered(2) })
    jest.spyOn(mock.api.library, 'assets').mockRejectedValue(new ApiError('Boom', 500))
    await userEvent.click((await checkOf(/letter/)).getByRole('radio', { name: 'Yes' }))
    await save()
    expect(await screen.findByText('Saved.')).toBeInTheDocument()
  })

  it('leaves nothing to save of an answer cleared as the item changed once more, so the rest can be saved', async () => {
    const { mock } = await open({ before: answered(1) })
    await userEvent.click((await checkOf(/letter/)).getByRole('radio', { name: 'Yes' }))
    await userEvent.click(items().getByRole('button', { name: /^b/ }))
    await screen.findByRole('heading', { level: 3, name: 'b' })
    await mock.api.graphemes.update(seedIds.grapheme('a'), { text: 'ả' })
    await userEvent.click(items().getByRole('button', { name: /^ạ/ }))
    expect(await screen.findByText('This item changed after you answered it, so your answer was cleared: look at it and answer again.')).toBeInTheDocument()
    const text = await checkOf(/letter/)
    expect(text.getByRole('radio', { name: 'Yes' })).not.toBeChecked()
    expect(text.getByLabelText('Comment (optional)')).toHaveValue('Clear')
    expect(items().getByRole('button', { name: /^ả/ })).toHaveTextContent('Part done')
    await userEvent.click((await checkOf(/Is the recording/)).getByRole('radio', { name: 'Yes' }))
    await save()
    expect(await screen.findByRole('heading', { level: 3, name: 'b' })).toBeInTheDocument()
  })

  it('has nothing to save once a comment typed on such a check is taken out again', async () => {
    await open({ before: answered(1) })
    const comment = (await checkOf(/letter/)).getByLabelText('Comment (optional)')
    const row = items().getByRole('button', { name: /^ạ/ })
    await userEvent.type(comment, ' x')
    expect(row).toHaveTextContent('Not saved')
    await userEvent.type(comment, '{Backspace}')
    expect(comment).toHaveValue('Clear ')
    await userEvent.type(comment, '{Backspace}')
    expect(comment).toHaveValue('Clear')
    expect(row).toHaveTextContent('Part done')
  })

  it('asks again what was answered before it changed, and takes the same answer', async () => {
    const { mock } = await open({ before: answered(1) })
    const text = await checkOf(/letter/)
    expect(text.getByRole('radio', { name: 'Yes' })).not.toBeChecked()
    expect(text.getByLabelText('Comment (optional)')).toHaveValue('Clear')
    expect(items().getByRole('button', { name: /^ạ/ })).not.toHaveTextContent('Not saved')
    await userEvent.click(text.getByRole('radio', { name: 'Yes' }))
    await userEvent.click((await checkOf(/Is the recording/)).getByRole('radio', { name: 'Yes' }))
    await save()
    await screen.findByRole('heading', { level: 3, name: 'b' })
    await expect(mock.api.library.asset(seedIds.grapheme('a'))).resolves.toMatchObject({ review: { state: 'nativeReviewed', changedSince: false } })
  })
})

describe('AssignmentPage: a recording that is not on the API (Git Issue 62)', () => {
  it('says it cannot be played here, not that it was removed', async () => {
    const { container } = await open({
      before: async ({ api }) => {
        const item = api.reviewAssignments.item
        jest.spyOn(api.reviewAssignments, 'item').mockImplementation(async (...args) => {
          const now = await item(...args)
          return { ...now, recordings: now.recordings.map((r) => ({ ...r, fileUrl: null })) }
        })
      },
    })
    expect((await checkOf(/Is the recording/)).getByText("This recording can't be played here.")).toBeInTheDocument()
    expect(screen.queryByText('This recording was removed.')).not.toBeInTheDocument()
    expect(container.querySelector('audio')).not.toBeInTheDocument()
  })
})

describe('AssignmentPage: reading and changing (Git Issue 62, US3 and US4)', () => {
  it.each(['admin', 'contributor'] as const)('is read only for %s, who is not the reviewer', async (role) => {
    const { container } = await open({ role })
    expect(await screen.findAllByText('Not answered yet')).toHaveLength(2)
    expect(screen.queryByRole('radio')).not.toBeInTheDocument()
    expect(screen.getByText('Only the person it is assigned to can answer.')).toBeInTheDocument()
    expect(screen.queryAllByText(/editor@curiouslearning\.org/)).toHaveLength(role === 'admin' ? 1 : 0)
    expect(screen.queryAllByRole('button', { name: 'Change' })).toHaveLength(role === 'admin' ? 1 : 0)
    expect(await axe(container)).toHaveNoViolations()
  })

  it('says when its reviewer can no longer review, and lets nobody answer', async () => {
    const lose = ({ controls }: ReturnType<typeof createMockApi>) => {
      controls.db.users = controls.db.users.map((u) => (u.id === EDITOR ? { ...u, role: 'contributor' } : u))
      return Promise.resolve()
    }
    const { unmount } = await open({ role: 'admin', before: lose })
    expect(screen.getByText('editor@curiouslearning.org can no longer review. Give the rest to someone else.')).toBeInTheDocument()
    unmount()
    // The reviewer, when the API still names them.
    await open({
      before: ({ api }) => {
        const get = api.reviewAssignments.get
        jest.spyOn(api.reviewAssignments, 'get').mockImplementation(async (id) => {
          const now = await get(id)
          return { ...now, reviewer: now.reviewer && { ...now.reviewer, canReview: false } }
        })
        return Promise.resolve()
      },
    })
    expect(await screen.findAllByText('Not answered yet')).toHaveLength(2)
    expect(screen.queryByRole('button', { name: 'Save and next' })).not.toBeInTheDocument()
  })

  it('changes the title, the due date and the reviewer, and keeps the typing when refused', async () => {
    const { mock } = await open({ role: 'admin' })
    await userEvent.click(screen.getByRole('button', { name: 'Change' }))
    const dialog = await screen.findByRole('dialog', { name: 'Change the assignment' })
    const form = within(dialog)
    const title = await form.findByLabelText('Title')
    expect(await axe(dialog)).toHaveNoViolations()
    await userEvent.clear(title)
    await userEvent.click(form.getByRole('button', { name: 'Save' }))
    expect(title).toHaveAccessibleDescription('Give the assignment a title.')
    await userEvent.type(title, 'Round 2')
    await userEvent.selectOptions(form.getByLabelText('Reviewer'), ADMIN)
    const update = jest.spyOn(mock.api.reviewAssignments, 'update')
    update.mockRejectedValueOnce(new ApiError('This assignment was cancelled', 409))
    await userEvent.click(form.getByRole('button', { name: 'Save' }))
    expect(await form.findByText("Couldn't change the assignment: This assignment was cancelled")).toBeInTheDocument()
    expect(title).toHaveValue('Round 2')
    await userEvent.click(form.getByRole('button', { name: 'Save' }))
    expect(await screen.findByRole('heading', { level: 2, name: 'Round 2' })).toBeInTheDocument()
    expect(update).toHaveBeenLastCalledWith(expect.any(String), { title: 'Round 2', reviewerId: ADMIN })
    // The reviewer is now the reader, who can answer.
    expect(await screen.findByRole('button', { name: 'Save and next' })).toBeInTheDocument()
  })

  it('cancels after asking', async () => {
    await open({ role: 'admin' })
    await userEvent.click(screen.getByRole('button', { name: 'Cancel assignment' }))
    await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Cancel the assignment' }))
    expect(await screen.findByText('Cancelled')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Change' })).not.toBeInTheDocument()
    // The button used is gone.
    expect(screen.getByRole('heading', { level: 2, name: 'Letters round 1' })).toHaveFocus()
  })

  /** Skips every check left, as the reviewer: the assignment is done. */
  const finish = async ({ api }: ReturnType<typeof createMockApi>, id: string) => {
    await api.reviewAssignments.update(id, { reviewerId: ADMIN })
    for (const { checks } of (await api.reviewAssignments.get(id)).items) for (const check of checks) await api.reviewAssignments.answer(id, check.id, { verdict: 'skipped', comment: 'No sound here' })
    await api.reviewAssignments.update(id, { reviewerId: EDITOR })
  }

  it('offers no cancelling of a done one, which can still be changed', async () => {
    await open({ role: 'admin', before: finish })
    expect(screen.getByText('Done', { selector: '.MuiChip-label' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Change' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Cancel assignment' })).not.toBeInTheDocument()
  })

  it('shows one that was finished meanwhile as done, and does not cancel it', async () => {
    const { mock, id } = await open({ role: 'admin' })
    await finish(mock, id)
    await userEvent.click(screen.getByRole('button', { name: 'Cancel assignment' }))
    await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Cancel the assignment' }))
    expect(await screen.findByText("Couldn't cancel the assignment: This review assignment is done, so it cannot be cancelled")).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Cancel assignment' })).not.toBeInTheDocument()
    expect(screen.getByText('2 of 2 done')).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 2, name: 'Letters round 1' })).toHaveFocus()
  })

  it.each(['nope', '99999999-0000-4000-8000-000000000001'])('says that %s does not exist', async (id) => {
    renderSection(ROUTES, { url: `/review-assignments/${id}`, role: 'user' })
    expect(await screen.findByText(/This review assignment doesn't exist/)).toBeInTheDocument()
  })
})
