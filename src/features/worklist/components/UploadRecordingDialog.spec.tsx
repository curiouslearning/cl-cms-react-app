import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'jest-axe'

import { ApiError, type WorklistItem } from '@/shared/api'
import { createMockApi } from '@/shared/api/mock/createMockApi'
import { seedIds } from '@/shared/api/mock/seed'
import { installMicrophone, type FakeMicrophone } from '@/test/microphone'
import { renderRoute } from '@/test/render'

import { UploadRecordingDialog, type MissingRecording } from './UploadRecordingDialog'

const user = () => userEvent.setup({ applyAccept: false })
const mp3 = () => new File(['id3'], 'a.mp3', { type: 'audio/mpeg' })
const fileField = () => screen.getByLabelText('Audio file')
const send = () => screen.getByRole('button', { name: 'Upload recording' })

/** The dialog for the first item of `type` in the English worklist (a letter: for its first sound). */
async function open(type: WorklistItem['type'] = 'word') {
  const mock = createMockApi({ signedInAs: 'user' })
  const item = (await mock.api.library.worklist('en', { type })).items[0]
  const language = (await mock.api.languages.list()).find((l) => l.code === 'en')
  if (!item || !language) throw new Error('The seed has no such item')
  const recording: MissingRecording = { item, sound: item.sounds?.[0] ?? null }
  const onClose = jest.fn()
  const onSaved = jest.fn()
  renderRoute(<UploadRecordingDialog recording={recording} language={language} onClose={onClose} onSaved={onSaved} />, {
    api: mock.api,
    controls: mock.controls,
    requireSession: false,
  })
  return { mock, recording, onClose, onSaved }
}

describe('UploadRecordingDialog (Git Issue 41, US2)', () => {
  afterEach(() => jest.restoreAllMocks())

  it('names the item and uploads the file with its note', async () => {
    const { mock, onSaved } = await open()
    const upload = jest.spyOn(mock.api.words, 'uploadAudio')
    const dialog = screen.getByRole('dialog', { name: 'Upload a recording' })
    expect(within(dialog).getByText('cat')).toHaveAttribute('lang', 'en')
    expect(await axe(document.body)).toHaveNoViolations()
    const file = mp3()
    await user().upload(fileField(), file)
    await user().type(screen.getByLabelText('Note about the recording (optional)'), '  read by Amina ')
    await user().click(send())
    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1))
    expect(upload).toHaveBeenCalledWith(seedIds.word('cat'), file, 'read by Amina')
    expect(screen.getByText('Audio saved')).toBeInTheDocument()
  })

  it("uploads a letter's recording onto the sound", async () => {
    const { mock, recording, onSaved } = await open('grapheme')
    const upload = jest.spyOn(mock.api.graphemes, 'uploadSoundAudio')
    const description = screen.getByText(/^Letter/)
    expect(within(description).getByText(recording.sound?.phoneme.label ?? '')).toHaveAttribute('lang', 'en')
    expect(description).toHaveTextContent(`sound ${recording.sound?.phoneme.label ?? ''} [${recording.sound?.phoneme.ipa ?? ''}], in English`)
    const file = mp3()
    await user().upload(fileField(), file)
    await user().click(send())
    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1))
    expect(upload).toHaveBeenCalledWith(recording.item.id, recording.sound?.id, file, undefined)
  })

  it.each(['syllable', 'sentence'] as const)('uploads the recording of a %s', async (type) => {
    const { mock, recording, onSaved } = await open(type)
    const upload = jest.spyOn(type === 'syllable' ? mock.api.syllables : mock.api.sentences, 'uploadAudio')
    const file = mp3()
    await user().upload(fileField(), file)
    await user().click(send())
    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1))
    expect(upload).toHaveBeenCalledWith(recording.item.id, file, undefined)
  })

  it('sends nothing without a file, or for one of another type or over 5 MB, and says why', async () => {
    const { mock, onSaved } = await open()
    const upload = jest.spyOn(mock.api.words, 'uploadAudio')
    await user().click(send())
    expect(screen.getByRole('alert')).toHaveTextContent('Choose an audio file.')
    await user().upload(fileField(), new File(['x'], 'a.flac', { type: 'audio/flac' }))
    expect(screen.getByRole('alert')).toHaveTextContent('"a.flac" is not an MP3, WAV, OGG or WebM audio file.')
    await user().upload(fileField(), new File([new Uint8Array(5 * 1024 * 1024 + 1)], 'big.mp3', { type: 'audio/mpeg' }))
    expect(screen.getByRole('alert')).toHaveTextContent('"big.mp3" is larger than 5 MB.')
    expect(fileField()).toHaveAccessibleDescription('"big.mp3" is larger than 5 MB.')
    await user().click(send())
    expect(upload).not.toHaveBeenCalled()
    expect(onSaved).not.toHaveBeenCalled()
  })

  it('stays open with the reason, the file and the note after a failed upload', async () => {
    const { mock, onSaved, onClose } = await open()
    const upload = jest.spyOn(mock.api.words, 'uploadAudio').mockRejectedValueOnce(new ApiError('Storage is full', 500))
    await user().upload(fileField(), mp3())
    await user().type(screen.getByLabelText('Note about the recording (optional)'), 'take 2')
    await user().click(send())
    expect(await screen.findByRole('alert')).toHaveTextContent('Storage is full')
    expect(onSaved).not.toHaveBeenCalled()
    // Focus stays where the next try is.
    expect(send()).toHaveFocus()
    // The request failed, not the file: its field is not marked, and keeps its hint.
    expect(fileField()).not.toHaveAttribute('aria-invalid')
    expect(fileField()).toHaveAccessibleDescription('MP3, WAV, OGG or WebM, up to 5 MB.')
    await user().click(send())
    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1))
    expect(upload).toHaveBeenLastCalledWith(seedIds.word('cat'), expect.any(File), 'take 2')
    expect(onClose).not.toHaveBeenCalled()
  })

  it('keeps the file and the note as they were sent while a recording uploads', async () => {
    const { mock } = await open()
    let fail: (error: Error) => void = () => undefined
    const upload = jest.spyOn(mock.api.words, 'uploadAudio').mockReturnValueOnce(new Promise((_resolve, reject) => (fail = reject)))
    const file = mp3()
    await user().upload(fileField(), file)
    const note = screen.getByLabelText('Note about the recording (optional)')
    await user().type(note, 'take 1')
    await user().click(send())
    expect(fileField()).toBeDisabled()
    // Read-only is announced and keeps the focus.
    expect(note).toHaveAttribute('readonly')
    await user().type(note, ' and more')
    expect(note).toHaveFocus()
    expect(note).toHaveValue('take 1')
    act(() => fail(new ApiError('Storage is full', 500)))
    expect(await screen.findByText('Storage is full')).toBeInTheDocument()
    expect(fileField()).toBeEnabled()
    expect(note).not.toHaveAttribute('readonly')
    await user().click(send())
    await waitFor(() => expect(upload).toHaveBeenLastCalledWith(seedIds.word('cat'), file, 'take 1'))
  })

  it('does not close while a recording uploads', async () => {
    const { mock, onClose } = await open()
    jest.spyOn(mock.api.words, 'uploadAudio').mockReturnValue(new Promise(() => undefined))
    await user().upload(fileField(), mp3())
    // There before the text, so a screen reader hears the text arrive.
    const status = within(screen.getByRole('dialog')).getByRole('status')
    expect(status).toBeEmptyDOMElement()
    await user().click(send())
    await waitFor(() => expect(status).toHaveTextContent('Uploading…'))
    expect(send()).toHaveAttribute('aria-disabled', 'true')
    await user().click(screen.getByRole('button', { name: 'Cancel' }))
    await user().keyboard('{Escape}')
    expect(onClose).not.toHaveBeenCalled()
  })
})

describe('UploadRecordingDialog: recording in the browser (Git Issue 41, slice 2)', () => {
  let mic: FakeMicrophone
  beforeEach(() => (mic = installMicrophone()))
  afterEach(() => {
    jest.restoreAllMocks()
    mic.restore()
  })
  const press = (name: string) => user().click(screen.getByRole('button', { name }))
  const record = async () => {
    await press(screen.queryByRole('button', { name: 'Record again' }) ? 'Record again' : 'Record')
    await user().click(await screen.findByRole('button', { name: 'Stop' }))
    await screen.findByLabelText('Your recording')
  }
  const take = expect.objectContaining({ name: 'recording.webm', type: 'audio/webm' }) as File

  it('uploads the recording with its note, and keeps both after a failed upload', async () => {
    const { mock, onSaved } = await open()
    const upload = jest.spyOn(mock.api.words, 'uploadAudio').mockRejectedValueOnce(new ApiError('Storage is full', 500))
    await record()
    expect(await axe(document.body)).toHaveNoViolations()
    await user().type(screen.getByLabelText('Note about the recording (optional)'), 'read by Amina')
    await user().click(send())
    expect(await screen.findByRole('alert')).toHaveTextContent('Storage is full')
    expect(screen.getByLabelText('Your recording')).toBeInTheDocument()
    await user().click(send())
    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1))
    expect(upload).toHaveBeenCalledTimes(2)
    expect(upload).toHaveBeenLastCalledWith(seedIds.word('cat'), take, 'read by Amina')
  })

  it('sends only the last of a chosen file and a recording', async () => {
    const { mock } = await open()
    const upload = jest.spyOn(mock.api.words, 'uploadAudio').mockRejectedValue(new ApiError('Storage is full', 500))
    await user().upload(fileField(), mp3())
    await record()
    // The field no longer shows the file that will not be sent.
    expect(fileField()).toHaveValue('')
    await user().click(send())
    await waitFor(() => expect(upload).toHaveBeenLastCalledWith(seedIds.word('cat'), take, undefined))
    await screen.findByText('Storage is full')
    const file = mp3()
    await user().upload(fileField(), file)
    expect(screen.queryByLabelText('Your recording')).not.toBeInTheDocument()
    await user().click(send())
    await waitFor(() => expect(upload).toHaveBeenLastCalledWith(seedIds.word('cat'), file, undefined))
  })

  it('sends the recording beside a clean file field when a bad file was refused after it', async () => {
    const { mock } = await open()
    const upload = jest.spyOn(mock.api.words, 'uploadAudio').mockRejectedValue(new ApiError('Storage is full', 500))
    await record()
    await user().upload(fileField(), new File(['x'], 'a.flac', { type: 'audio/flac' }))
    expect(fileField()).toHaveAccessibleDescription('"a.flac" is not an MP3, WAV, OGG or WebM audio file.')
    expect(screen.getByLabelText('Your recording')).toBeInTheDocument()
    await user().click(send())
    await waitFor(() => expect(upload).toHaveBeenLastCalledWith(seedIds.word('cat'), take, undefined))
    await screen.findByText('Storage is full')
    expect(fileField()).not.toHaveAttribute('aria-invalid')
    expect(fileField()).toHaveAccessibleDescription('MP3, WAV, OGG or WebM, up to 5 MB.')
  })

  it('asks for a file or a recording, and to stop before it uploads', async () => {
    const { mock, onSaved } = await open()
    const upload = jest.spyOn(mock.api.words, 'uploadAudio')
    await user().click(send())
    expect(screen.getByRole('alert')).toHaveTextContent('Choose an audio file or record one.')
    await press('Record')
    await screen.findByRole('button', { name: 'Stop' })
    expect(fileField()).toBeDisabled()
    await user().click(send())
    expect(screen.getByText('Stop the recording first.')).toBeInTheDocument()
    expect(upload).not.toHaveBeenCalled()
    await press('Stop')
    await screen.findByLabelText('Your recording')
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    await user().click(send())
    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1))
  })

  it('takes a file while the browser waits for an answer, which ends the attempt', async () => {
    mic.restore()
    let allow: () => void = () => undefined
    mic = installMicrophone({ ask: () => new Promise((resolve) => (allow = resolve)) })
    const { mock, onSaved } = await open()
    const upload = jest.spyOn(mock.api.words, 'uploadAudio')
    await press('Record')
    await user().click(send())
    expect(screen.getByRole('alert')).toHaveTextContent('Answer the browser about the microphone first, or choose a file.')
    expect(fileField()).toBeEnabled()
    const file = mp3()
    await user().upload(fileField(), file)
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Record' })).not.toHaveAttribute('aria-disabled')
    // The answer comes too late: the microphone is let go and the file stays.
    await act(async () => {
      allow()
      await Promise.resolve()
    })
    await waitFor(() => expect(mic.inUse()).toBe(0))
    expect(screen.getByRole('button', { name: 'Record' })).toBeInTheDocument()
    await user().click(send())
    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1))
    expect(upload).toHaveBeenCalledWith(seedIds.word('cat'), file, undefined)
  })

  it('does not record again while the recording uploads', async () => {
    const { mock } = await open()
    jest.spyOn(mock.api.words, 'uploadAudio').mockReturnValue(new Promise(() => undefined))
    await record()
    await user().click(send())
    await waitFor(() => expect(screen.getByRole('button', { name: 'Record again' })).toHaveAttribute('aria-disabled', 'true'))
  })

  it.each(['Cancel', 'Close', 'Escape'])('asks before %s discards a recording that was not uploaded (Git Issue 200)', async (way) => {
    const { onClose } = await open()
    await record()
    const leave = () => (way === 'Escape' ? user().keyboard('{Escape}') : press(way))
    await leave()
    const question = await screen.findByRole('alertdialog', { name: 'Discard the recording?' })
    await user().click(within(question).getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())
    expect(onClose).not.toHaveBeenCalled()
    expect(screen.getByLabelText('Your recording')).toBeInTheDocument()
    await leave()
    await user().click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Discard' }))
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1))
    expect(onClose).toHaveBeenCalledWith(false)
  })

  it('asks while it records, and after an upload that failed (Git Issue 200)', async () => {
    const { mock, onClose } = await open()
    jest.spyOn(mock.api.words, 'uploadAudio').mockRejectedValue(new ApiError('Storage is full', 500))
    await press('Record')
    await screen.findByRole('button', { name: 'Stop' })
    await press('Cancel')
    await user().click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())
    await press('Stop')
    await screen.findByLabelText('Your recording')
    await user().click(send())
    await screen.findByText('Storage is full')
    await press('Cancel')
    await user().click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Discard' }))
    await waitFor(() => expect(onClose).toHaveBeenCalledWith(true))
  })

  it.each(['Cancel', 'Close', 'Escape'])('%s asks nothing when there is no recording (Git Issue 200)', async (way) => {
    const { onClose } = await open()
    await user().upload(fileField(), mp3())
    await (way === 'Escape' ? user().keyboard('{Escape}') : press(way))
    expect(onClose).toHaveBeenCalledTimes(1)
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
  })
})
