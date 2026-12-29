import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'jest-axe'
import { useState } from 'react'

import { createMockApi } from '@/shared/api/mock/createMockApi'
import { seedIds } from '@/shared/api/mock/seed'
import { renderRoute } from '@/test/render'

import type { AudioPlayback } from './useAudioPlayback'
import { AssetDetail } from './AssetDetail'

const CAT = seedIds.word('cat')
const file = (name = 'a.mp3') => new File([name], name, { type: 'audio/mpeg' })
const playback = (): AudioPlayback => ({ state: 'idle', activeId: null, play: jest.fn(), stop: jest.fn() })

function open(mock = createMockApi({ signedInAs: 'user' }), assetId = CAT) {
  const view = renderRoute(
    <aside aria-label="Asset detail">
      <AssetDetail assetId={assetId} playback={playback()} onClear={jest.fn()} editable />
    </aside>,
    { api: mock.api, controls: mock.controls, requireSession: false },
  )
  return { mock, view }
}
const section = async () => within(await screen.findByRole('region', { name: 'Recordings' }))
const show = async () => userEvent.click((await section()).getByRole('button', { name: 'Show recordings' }))

async function twice() {
  const mock = createMockApi({ signedInAs: 'user' })
  await mock.api.words.uploadAudio(CAT, file())
  await mock.api.words.uploadAudio(CAT, file('b.mp3'), 'less echo')
  return mock
}

// The letter "c" of the mock and two sounds it had before.
const PLAYERS = ['Sound /k/, version 1', 'A removed sound, version 1 (1 of 2)', 'A removed sound, version 1 (2 of 2)']

// Git Issue 39: every recording that was served is kept.
describe('AssetDetail: recordings (Git Issue 39)', () => {
  afterEach(() => jest.restoreAllMocks())

  it('lists the recordings when opened, newest first, the served one marked in words, each to play', async () => {
    const mock = await twice()
    const read = jest.spyOn(mock.api.library, 'audioVersions')
    open(mock)
    await section()
    expect(read).not.toHaveBeenCalled()
    await show()
    const items = await (await section()).findAllByRole('listitem')
    expect(items).toHaveLength(2)
    const [second, first] = items.map((item) => within(item))
    expect(second?.getByText('Version 2')).toBeInTheDocument()
    expect(second?.getByText('Served to the apps')).toBeInTheDocument()
    expect(second?.getByText('less echo')).toBeInTheDocument()
    expect(second?.getByText(/Uploaded by .+@/)).toBeInTheDocument()
    expect(second?.getByLabelText('Version 2')).toHaveAttribute('src', expect.stringMatching(/^data:audio\//))
    expect(first?.getByText('Version 1')).toBeInTheDocument()
    expect(first?.queryByText('Served to the apps')).not.toBeInTheDocument()
    expect((await section()).getByRole('button', { name: 'Hide recordings' })).toHaveAttribute('aria-expanded', 'true')
  })

  it('says when a recording is from before versions were kept, and when there is none', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    const cat = mock.controls.db.words.find((w) => w.id === CAT)
    if (cat) cat.audio = { dataUrl: 'data:audio/mpeg;base64,b2xk', type: 'audio/mpeg' }
    const { view } = open(mock)
    await show()
    expect(await (await section()).findByText('From before versions were kept')).toBeInTheDocument()
    view.unmount()
    open(createMockApi({ signedInAs: 'user' }))
    await show()
    expect(await (await section()).findByText('No recordings yet')).toBeInTheDocument()
  })

  it('names no uploader when the API gives none (a contributor)', async () => {
    const mock = await twice()
    const all = await mock.api.library.audioVersions(CAT)
    jest.spyOn(mock.api.library, 'audioVersions').mockResolvedValue(all.map((v) => ({ ...v, uploadedBy: null })))
    open(mock)
    await show()
    expect(await (await section()).findAllByText(/^Uploaded/)).toHaveLength(2)
    expect((await section()).queryByText(/@/)).not.toBeInTheDocument()
  })

  it("lists a letter's recordings in its sounds' order, a removed sound's last, no two players with one name", async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    const letter = seedIds.grapheme('c')
    const sound = mock.controls.db.sounds.find((s) => s.graphemeId === letter)
    await mock.api.graphemes.uploadSoundAudio(letter, sound?.id ?? '', file())
    const [kept] = await mock.api.library.audioVersions(letter)
    if (!kept) throw new Error('No recording')
    jest.spyOn(mock.api.library, 'audioVersions').mockResolvedValue([{ ...kept, id: 'x', soundId: 'gone' }, { ...kept, id: 'y', soundId: 'gone too' }, kept])
    open(mock, letter)
    await show()
    const items = await (await section()).findAllByRole('listitem')
    expect(items.map((item) => item.querySelector('audio')?.getAttribute('aria-label'))).toEqual(PLAYERS)
  })

  it('follows a removal while it is open: the recordings stay, none is served', async () => {
    const mock = await twice()
    renderRoute(<Panel />, { api: mock.api, controls: mock.controls, requireSession: false })
    await show()
    expect(await (await section()).findByText('Served to the apps')).toBeInTheDocument()
    await mock.api.words.removeAudio(CAT)
    await userEvent.click(screen.getByRole('button', { name: 'Reload the panel' }))
    await waitFor(async () => expect((await section()).queryByText('Served to the apps')).not.toBeInTheDocument())
    expect((await section()).getAllByRole('listitem')).toHaveLength(2)
  })

  it("sets one recording's review state, apart from the other's and the item's (Git Issue 40)", async () => {
    const mock = await twice()
    open(mock)
    await show()
    const item = async (index: number) => within((await (await section()).findAllByRole('listitem')).filter((li) => li.querySelector('audio'))[index] ?? document.body)
    expect((await item(1)).getByText('Not reviewed')).toBeInTheDocument()
    await userEvent.click((await item(1)).getByRole('button', { name: 'Review: Version 1' }))
    await userEvent.selectOptions((await item(1)).getByRole('combobox', { name: 'State' }), 'problemFound')
    await userEvent.type((await item(1)).getByRole('textbox', { name: 'Comment' }), 'echo')
    await userEvent.click((await item(1)).getByRole('button', { name: 'Save review' }))
    // The recording's state, and its first entry.
    await waitFor(async () => expect((await item(1)).getAllByText('Problem found', { selector: ':not(option)' })).toHaveLength(2))
    expect((await item(0)).getByText('Not reviewed')).toBeInTheDocument()
    const own = within(screen.getByRole('region', { name: 'Review status' }))
    expect(own.getByText('Not reviewed')).toBeInTheDocument()
    await userEvent.click(own.getByRole('button', { name: 'Review: cat' }))
    expect(await own.findByText('No reviews yet')).toBeInTheDocument()
    // Both forms are open: each says what it is about.
    expect(screen.getByRole('form', { name: 'Review of Version 1' })).toBeInTheDocument()
    expect(screen.getByRole('form', { name: 'Review of cat' })).toBeInTheDocument()
  })

  it('keeps a draft and a running save when the list is hidden, stops a player, and reads the list again when shown (Git Issue 40)', async () => {
    const mock = await twice()
    const pause = jest.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => undefined)
    let done: () => void = () => undefined
    const add = jest.spyOn(mock.api.library, 'addRecordingReview').mockReturnValueOnce(new Promise((resolve) => { done = () => resolve({} as never) }))
    const read = jest.spyOn(mock.api.library, 'audioVersions')
    open(mock)
    await show()
    const toggle = async (name: string) => userEvent.click((await section()).getByRole('button', { name }))
    await userEvent.click(await (await section()).findByRole('button', { name: 'Review: Version 2' }))
    await userEvent.type((await section()).getByRole('textbox', { name: 'Comment' }), 'echo')
    await toggle('Hide recordings')
    expect(pause).toHaveBeenCalledTimes(2)
    expect((await section()).queryByRole('listitem')).not.toBeInTheDocument()
    expect((await section()).getByRole('button', { name: 'Show recordings' })).toHaveAttribute('aria-expanded', 'false')
    expect(read).toHaveBeenCalledTimes(1)
    await toggle('Show recordings')
    await waitFor(() => expect(read).toHaveBeenCalledTimes(2))
    expect((await section()).getByRole('textbox', { name: 'Comment' })).toHaveValue('echo')
    await toggle('Save review')
    await toggle('Hide recordings')
    await toggle('Show recordings')
    await toggle('Saving…')
    expect(add).toHaveBeenCalledTimes(1)
    done()
    await waitFor(async () => expect((await section()).getByRole('textbox', { name: 'Comment' })).toHaveValue(''))
  })

  it('says on a recording that its item changed since its review (Git Issue 40)', async () => {
    const mock = await twice()
    const [, first] = await mock.api.library.audioVersions(CAT)
    await mock.api.library.addRecordingReview(first?.id ?? '', { state: 'nativeReviewed' })
    await mock.api.words.update(CAT, { gloss: 'another pet' })
    open(mock)
    await show()
    const items = (await (await section()).findAllByRole('listitem')).map((item) => within(item))
    expect(items[1]?.getByText('Native reviewed')).toBeInTheDocument()
    expect(items[1]?.getByText('Its item changed since this review')).toBeInTheDocument()
    expect(items[0]?.queryByText(/changed since/i)).not.toBeInTheDocument()
  })

  it('shows a failed load with "Try again", and the rest of the panel works', async () => {
    const mock = await twice()
    jest.spyOn(mock.api.library, 'audioVersions').mockRejectedValueOnce(new Error('boom'))
    open(mock)
    await show()
    expect(await (await section()).findByText("Couldn't load the recordings: boom")).toBeInTheDocument()
    await userEvent.click((await section()).getByRole('button', { name: 'Try again' }))
    expect(await (await section()).findByText('Version 2')).toBeInTheDocument()
  })

  it('has no accessibility violations with the list open', async () => {
    const { view } = open(await twice())
    await show()
    await userEvent.click(await (await section()).findByRole('button', { name: 'Review: Version 2' }))
    await (await section()).findByText('No reviews yet')
    expect(await axe(view.container)).toHaveNoViolations()
  })
})

/** The panel as the page drives it: a change elsewhere bumps `refresh`. */
function Panel() {
  const [refresh, setRefresh] = useState(0)
  return (
    <>
      <button type="button" onClick={() => setRefresh((n) => n + 1)}>
        Reload the panel
      </button>
      <AssetDetail assetId={CAT} refresh={refresh} playback={playback()} onClear={jest.fn()} editable />
    </>
  )
}
