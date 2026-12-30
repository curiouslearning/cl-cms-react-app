import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'jest-axe'
import { useState } from 'react'

import type { AssetReview } from '@/shared/api'
import { createMockApi } from '@/shared/api/mock/createMockApi'
import { seedIds } from '@/shared/api/mock/seed'
import { renderRoute } from '@/test/render'

import type { AudioPlayback } from './useAudioPlayback'
import { AssetDetail } from './AssetDetail'

const playback = (): AudioPlayback => ({ state: 'idle', activeId: null, play: jest.fn(), stop: jest.fn() })

function open(letter: string, { role = 'user', mock = createMockApi({ signedInAs: role }) }: { readonly role?: 'user' | 'contributor'; readonly mock?: ReturnType<typeof createMockApi> } = {}) {
  const onChanged = jest.fn()
  const view = renderRoute(
    <aside aria-label="Asset detail">
      <AssetDetail assetId={seedIds.grapheme(letter)} playback={playback()} onClear={jest.fn()} onChanged={onChanged} editable={role !== 'contributor'} />
    </aside>,
    { api: mock.api, controls: mock.controls, requireSession: false },
  )
  return { mock, view, onChanged }
}
const section = async () => within(await screen.findByRole('region', { name: 'Review status' }))
const press = async (name: string) => userEvent.click((await section()).getByRole('button', { name }))
const entries = async () => (await (await section()).findAllByRole('listitem')).map((item) => within(item))

// Git Issue 40: the seeded letters a, b, c and d are in different states.
describe('AssetDetail: review status (Git Issue 40)', () => {
  afterEach(() => jest.restoreAllMocks())

  it('says the state and when it was set, and that the item changed since', async () => {
    const { view } = open('d')
    expect((await section()).getByText('Native reviewed')).toBeInTheDocument()
    expect((await section()).getByText('Changed since its review')).toBeInTheDocument()
    expect((await section()).getByText(/^Set/)).toBeInTheDocument()
    view.unmount()
    open('e')
    expect((await section()).getByText('Not reviewed')).toBeInTheDocument()
    expect((await section()).queryByText('Changed since its review')).not.toBeInTheDocument()
    expect((await section()).queryByText(/^Set/)).not.toBeInTheDocument()
  })

  it('reads the history only when opened: newest first, with the comment, who, and whether a token did it', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    const read = jest.spyOn(mock.api.library, 'reviews')
    open('a', { mock })
    await section()
    expect(read).not.toHaveBeenCalled()
    await press('Review: a')
    const [first, second, ...more] = await entries()
    expect(more).toEqual([])
    expect(first?.getByText('Native reviewed')).toBeInTheDocument()
    expect(first?.getByText('Checked with a teacher')).toBeInTheDocument()
    expect(first?.getByText(/^By .+@.+,$/)).toBeInTheDocument()
    expect(second?.getByText('AI checked')).toBeInTheDocument()
    expect(second?.getByText(/with a token/)).toBeInTheDocument()
    expect((await section()).getByRole('button', { name: 'Close review: a' })).toHaveAttribute('aria-expanded', 'true')
  })

  it('sets a state with a comment: the section and the history show it, the page is told, focus stays', async () => {
    const { onChanged } = open('e')
    await press('Review: e')
    expect(await (await section()).findByText('No reviews yet')).toBeInTheDocument()
    await userEvent.selectOptions((await section()).getByRole('combobox', { name: 'State' }), 'nativeReviewed')
    await userEvent.type((await section()).getByRole('textbox', { name: 'Comment' }), 'Clear')
    await press('Save review')
    const [entry] = await entries()
    expect(entry?.getByText('Native reviewed')).toBeInTheDocument()
    expect(entry?.getByText('Clear')).toBeInTheDocument()
    await waitFor(async () => expect((await section()).queryByText('Not reviewed', { selector: ':not(option)' })).not.toBeInTheDocument())
    expect(onChanged).toHaveBeenCalledTimes(1)
    expect((await section()).getByRole('textbox', { name: 'Comment' })).toHaveValue('')
    expect((await section()).getByRole('combobox', { name: 'State' })).toHaveValue('')
    expect((await section()).getByRole('button', { name: 'Save review' })).toHaveFocus()
  })

  it('keeps the state for a comment alone', async () => {
    open('c')
    await press('Review: c')
    await userEvent.type((await section()).getByRole('textbox', { name: 'Comment' }), 'New picture asked for')
    await press('Save review')
    await waitFor(async () => expect(await entries()).toHaveLength(2))
    expect((await entries())[0]?.getByText('Comment')).toBeInTheDocument()
    expect((await section()).getAllByText('Problem found', { selector: ':not(option)' })).toHaveLength(2)
  })

  it('sends nothing without a state or a comment, nor a problem without a comment, and says why at the comment', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    const add = jest.spyOn(mock.api.library, 'addReview')
    open('e', { mock })
    await press('Review: e')
    await press('Save review')
    const comment = (await section()).getByRole('textbox', { name: 'Comment' })
    expect(comment).toHaveAccessibleDescription('Choose a state or write a comment')
    expect(comment).toHaveFocus()
    await userEvent.selectOptions((await section()).getByRole('combobox', { name: 'State' }), 'problemFound')
    await userEvent.type(comment, '  ')
    await press('Save review')
    expect(comment).toHaveAccessibleDescription('Say what the problem is')
    expect(add).not.toHaveBeenCalled()
  })

  it('shows a refusal and keeps what was typed; a failed history has "Try again"', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    jest.spyOn(mock.api.library, 'addReview').mockRejectedValueOnce(new Error('gone'))
    jest.spyOn(mock.api.library, 'reviews').mockRejectedValueOnce(new Error('boom'))
    open('e', { mock })
    await press('Review: e')
    expect(await (await section()).findByText("Couldn't load the review history: boom")).toBeInTheDocument()
    await press('Try again')
    expect(await (await section()).findByText('No reviews yet')).toBeInTheDocument()
    await userEvent.type((await section()).getByRole('textbox', { name: 'Comment' }), 'Hm')
    await press('Save review')
    expect(await (await section()).findByText('gone')).toBeInTheDocument()
    expect((await section()).getByRole('textbox', { name: 'Comment' })).toHaveValue('Hm')
  })

  it('keeps what is typed while a save runs: only what was sent is cleared', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    let done: (review: AssetReview) => void = () => undefined
    jest.spyOn(mock.api.library, 'addReview').mockReturnValueOnce(new Promise((resolve) => { done = resolve }))
    open('e', { mock })
    await press('Review: e')
    await userEvent.selectOptions((await section()).getByRole('combobox', { name: 'State' }), 'aiChecked')
    await userEvent.type((await section()).getByRole('textbox', { name: 'Comment' }), 'Clear')
    await press('Save review')
    await userEvent.type((await section()).getByRole('textbox', { name: 'Comment' }), ', and slow')
    done({} as AssetReview)
    await waitFor(async () => expect((await section()).getByRole('combobox', { name: 'State' })).toHaveValue(''))
    expect((await section()).getByRole('textbox', { name: 'Comment' })).toHaveValue('Clear, and slow')
  })

  it('says that the item no longer exists on a 404, and Reload reads the panel again', async () => {
    const { mock, onChanged } = open('e')
    await press('Review: e')
    await mock.api.graphemes.remove(seedIds.grapheme('e'))
    await userEvent.type((await section()).getByRole('textbox', { name: 'Comment' }), 'Hm')
    await press('Save review')
    expect(await (await section()).findByRole('alert')).toHaveTextContent('This item no longer exists.')
    expect((await section()).getByRole('textbox', { name: 'Comment' })).toHaveValue('Hm')
    expect(onChanged).not.toHaveBeenCalled()
    await press('Reload')
    expect(await screen.findByText('This item no longer exists')).toBeInTheDocument()
    expect(onChanged).toHaveBeenCalledTimes(1)
  })

  it('sends the marker of the content on screen, and says so and offers Reload when it changed since', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    const add = jest.spyOn(mock.api.library, 'addReview')
    open('e', { mock })
    await press('Review: e')
    const seen = (await mock.api.library.asset(seedIds.grapheme('e'))).contentMarker
    await mock.api.graphemes.update(seedIds.grapheme('e'), { text: 'é' })
    await userEvent.selectOptions((await section()).getByRole('combobox', { name: 'State' }), 'nativeReviewed')
    await press('Save review')
    expect(await (await section()).findByRole('alert')).toHaveTextContent('This item changed after you opened it. Reload it and check it again.')
    expect(add).toHaveBeenLastCalledWith(seedIds.grapheme('e'), { state: 'nativeReviewed', contentMarker: seen })
    await press('Reload')
    expect(await screen.findByRole('button', { name: 'Close review: é' })).toBeInTheDocument()
    expect((await section()).queryByRole('alert')).not.toBeInTheDocument()
    expect((await section()).getByRole('textbox', { name: 'Comment' })).toHaveFocus()
    expect((await section()).getByRole('combobox', { name: 'State' })).toHaveValue('nativeReviewed')
    expect((await section()).getByRole('status')).toHaveTextContent(CHANGED)
    await press('Save review')
    expect(await screen.findByText('Review saved')).toBeInTheDocument()
    expect((await section()).getByRole('status')).toBeEmptyDOMElement()
  })

  it('drops the message about old content when the panel is read again by another way, and speaks of a draft only', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    const e = seedIds.grapheme('e')
    renderRoute(<Panel assetId={e} />, { api: mock.api, controls: mock.controls, requireSession: false })
    await press('Review: e')
    await mock.api.graphemes.update(e, { text: 'é' })
    await userEvent.click(screen.getByRole('button', { name: 'Read again' }))
    await screen.findByRole('button', { name: 'Close review: é' })
    expect((await section()).getByRole('status')).toBeEmptyDOMElement()
    await userEvent.type((await section()).getByRole('textbox', { name: 'Comment' }), 'Hm')
    await mock.api.graphemes.update(e, { text: 'ê' })
    await press('Save review')
    expect(await (await section()).findByRole('alert')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Read again' }))
    await screen.findByRole('button', { name: 'Close review: ê' })
    expect((await section()).queryByRole('alert')).not.toBeInTheDocument()
    expect((await section()).getByRole('status')).toHaveTextContent(CHANGED)
    await userEvent.clear((await section()).getByRole('textbox', { name: 'Comment' }))
    expect((await section()).getByRole('status')).toBeEmptyDOMElement()
  })

  it('keeps the item and the draft on screen when the Reload fails, until "Try again" reads it', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    open('e', { mock })
    await press('Review: e')
    await mock.api.graphemes.update(seedIds.grapheme('e'), { text: 'é' })
    await userEvent.type((await section()).getByRole('textbox', { name: 'Comment' }), 'Half a sentence')
    await press('Save review')
    await (await section()).findByRole('alert')
    jest.spyOn(mock.api.library, 'asset').mockRejectedValueOnce(new Error('offline'))
    await press('Reload')
    expect(await screen.findByText("Couldn't load the item: offline")).toBeInTheDocument()
    expect((await section()).getByRole('textbox', { name: 'Comment' })).toHaveValue('Half a sentence')
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByRole('button', { name: 'Close review: é' })).toBeInTheDocument()
    expect(screen.queryByText("Couldn't load the item: offline")).not.toBeInTheDocument()
    expect((await section()).getByRole('textbox', { name: 'Comment' })).toHaveValue('Half a sentence')
  })

  it("keeps a recording's draft when its list can't be read again", async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    await mock.api.words.uploadAudio(seedIds.word('cat'), new File(['a'], 'a.mp3', { type: 'audio/mpeg' }))
    renderRoute(<AssetDetail assetId={seedIds.word('cat')} playback={playback()} onClear={jest.fn()} editable />, { api: mock.api, controls: mock.controls, requireSession: false })
    const recordings = async () => within(await screen.findByRole('region', { name: 'Recordings' }))
    await userEvent.click((await recordings()).getByRole('button', { name: 'Show recordings' }))
    await userEvent.click(await (await recordings()).findByRole('button', { name: 'Review: Version 1' }))
    await userEvent.type((await recordings()).getByRole('textbox', { name: 'Comment' }), 'echo')
    await mock.api.words.update(seedIds.word('cat'), { gloss: 'another pet' })
    await userEvent.click((await recordings()).getByRole('button', { name: 'Save review' }))
    jest.spyOn(mock.api.library, 'audioVersions').mockRejectedValueOnce(new Error('offline'))
    await userEvent.click(await (await recordings()).findByRole('button', { name: 'Reload' }))
    expect(await (await recordings()).findByText("Couldn't load the recordings: offline")).toBeInTheDocument()
    expect((await recordings()).getByRole('textbox', { name: 'Comment' })).toHaveValue('echo')
  })

  it('says when only the newest entries of a long history are shown', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    const reviews = mock.api.library.reviews
    jest.spyOn(mock.api.library, 'reviews').mockImplementation(async (id) => ({ ...(await reviews(id)), total: 201 }))
    open('b', { mock })
    await press('Review: b')
    expect(await (await section()).findByText('Only the newest 200 of 201 entries, this item’s and its recordings’, are read.')).toBeInTheDocument()
    expect((await section()).queryByText('No reviews yet')).not.toBeInTheDocument()
  })

  it('does not say "No reviews yet" when older entries were not read', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    jest.spyOn(mock.api.library, 'reviews').mockResolvedValue({ items: [], total: 201, limit: 200, offset: 0 })
    open('b', { mock })
    await press('Review: b')
    expect(await (await section()).findByText('None among the newest 200')).toBeInTheDocument()
    expect((await section()).queryByText('No reviews yet')).not.toBeInTheDocument()
  })

  it('clears the refusal, and an earlier error, when a field changes', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    jest.spyOn(mock.api.library, 'addReview').mockRejectedValueOnce(new Error('boom'))
    open('e', { mock })
    await press('Review: e')
    await press('Save review')
    expect((await section()).getByRole('alert')).toBeInTheDocument()
    await userEvent.selectOptions((await section()).getByRole('combobox', { name: 'State' }), 'aiChecked')
    expect((await section()).queryByRole('alert')).not.toBeInTheDocument()
    await press('Save review')
    expect(await (await section()).findByRole('alert')).toHaveTextContent('boom')
    await userEvent.type((await section()).getByRole('textbox', { name: 'Comment' }), 'x')
    expect((await section()).queryByRole('alert')).not.toBeInTheDocument()
  })

  it('says before the save that Problem found needs a comment', async () => {
    open('e')
    await press('Review: e')
    const state = (await section()).getByRole('combobox', { name: 'State' })
    const comment = (await section()).getByRole('textbox', { name: 'Comment' })
    expect(comment).not.toBeRequired()
    await userEvent.selectOptions(state, 'problemFound')
    expect(comment).toBeRequired()
    expect(comment).toHaveAccessibleDescription('Problem found needs a comment')
    await userEvent.selectOptions(state, 'aiChecked')
    expect(comment).not.toBeRequired()
    expect(comment).not.toHaveAccessibleDescription()
  })

  it('keeps a draft when the form is closed and opened again, and a save still running with it', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    let done: (review: AssetReview) => void = () => undefined
    const add = jest.spyOn(mock.api.library, 'addReview').mockReturnValueOnce(new Promise((resolve) => { done = resolve }))
    open('e', { mock })
    await press('Review: e')
    await userEvent.selectOptions((await section()).getByRole('combobox', { name: 'State' }), 'aiChecked')
    await userEvent.type((await section()).getByRole('textbox', { name: 'Comment' }), 'Half')
    await press('Close review: e')
    await press('Review: e')
    expect((await section()).getByRole('combobox', { name: 'State' })).toHaveValue('aiChecked')
    expect((await section()).getByRole('textbox', { name: 'Comment' })).toHaveValue('Half')
    await press('Save review')
    await press('Close review: e')
    await press('Review: e')
    await press('Saving…')
    expect(add).toHaveBeenCalledTimes(1)
    done({} as AssetReview)
    await waitFor(async () => expect((await section()).getByRole('textbox', { name: 'Comment' })).toHaveValue(''))
  })

  it('sends one review for two presses, and keeps focus on the button after a refusal', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    let fail: (error: Error) => void = () => undefined
    const add = jest.spyOn(mock.api.library, 'addReview').mockReturnValueOnce(new Promise((_resolve, reject) => { fail = reject }))
    open('e', { mock })
    await press('Review: e')
    await userEvent.type((await section()).getByRole('textbox', { name: 'Comment' }), 'Hm')
    const save = (await section()).getByRole('button', { name: 'Save review' })
    await userEvent.dblClick(save)
    expect(add).toHaveBeenCalledTimes(1)
    save.focus()
    fail(new Error('no'))
    expect(await (await section()).findByText('no')).toBeInTheDocument()
    expect(save).toHaveFocus()
    expect(save).toHaveAccessibleName('Save review')
  })

  it('gives a contributor the state and the history without names, and no form', async () => {
    open('a', { role: 'contributor' })
    await press('Show history: a')
    expect(await entries()).toHaveLength(2)
    expect((await section()).queryByText(/@/)).not.toBeInTheDocument()
    expect((await section()).queryByRole('combobox')).not.toBeInTheDocument()
    expect((await section()).getByRole('button', { name: 'Hide history: a' })).toBeInTheDocument()
  })

  it('has no accessibility violations with the form open and refused', async () => {
    const { view } = open('a')
    await press('Review: a')
    await entries()
    await press('Save review')
    expect(await axe(view.container)).toHaveNoViolations()
  })
})

const CHANGED = 'The item changed since you started this review. Check it again before you save.'

/** The panel as the page drives it: a change elsewhere bumps `refresh`. */
function Panel({ assetId }: { readonly assetId: string }) {
  const [refresh, setRefresh] = useState(0)
  return (
    <>
      <button type="button" onClick={() => setRefresh((n) => n + 1)}>
        Read again
      </button>
      <AssetDetail assetId={assetId} refresh={refresh} playback={playback()} onClear={jest.fn()} editable />
    </>
  )
}
