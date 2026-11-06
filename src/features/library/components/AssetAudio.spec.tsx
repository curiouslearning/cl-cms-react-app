import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'jest-axe'

import { ApiError, type AssetType } from '@/shared/api'
import { createMockApi } from '@/shared/api/mock/createMockApi'
import { seedIds } from '@/shared/api/mock/seed'

import { AssetAudio } from './AssetAudio'
import { renderForm } from './renderForm'

const mp3 = (name = 'a.mp3') => new File(['id3'], name, { type: 'audio/mpeg' })
const user = () => userEvent.setup({ applyAccept: false })

async function open({ id = seedIds.word('cat'), withAudio = false, role = 'user' as 'user' | 'contributor', mock = createMockApi({ signedInAs: role }) } = {}) {
  if (withAudio) await mock.api.words.uploadAudio(id, mp3())
  const asset = await mock.api.library.asset(id)
  const onChanged = jest.fn()
  const view = renderForm(() => <AssetAudio asset={asset} editable={role !== 'contributor'} onChanged={onChanged} />, { mock, role })
  return { ...view, mock, onChanged, asset }
}
const audioSection = async () => within(await screen.findByRole('region', { name: 'Audio' }))

describe('AssetAudio actions (spec 016, US4 scenario 5)', () => {
  afterEach(() => jest.restoreAllMocks())

  it('uploads a file for an item without audio: "Upload audio", PUT, reports the change', async () => {
    const { mock, onChanged } = await open()
    const upload = jest.spyOn(mock.api.words, 'uploadAudio')
    expect(await screen.findByText('No audio yet')).toBeInTheDocument()
    expect((await audioSection()).queryByRole('button', { name: 'Remove audio' })).not.toBeInTheDocument()
    await user().upload(screen.getByLabelText('Choose the audio of cat file'), mp3())
    expect(await screen.findByText('Audio saved')).toBeInTheDocument()
    expect(upload).toHaveBeenCalledWith(seedIds.word('cat'), expect.any(File))
    expect(mock.controls.db.words.find((w) => w.id === seedIds.word('cat'))?.audio).not.toBeNull()
    expect(onChanged).toHaveBeenCalledTimes(1)
  })

  it('offers "Replace audio" and "Remove audio" when there is audio, and replaces it', async () => {
    const { mock, onChanged } = await open({ withAudio: true })
    expect(await (await audioSection()).findByRole('button', { name: 'Replace audio' })).toBeInTheDocument()
    expect((await audioSection()).getByRole('button', { name: 'Remove audio' })).toBeInTheDocument()
    expect((await audioSection()).queryByRole('button', { name: 'Upload audio' })).not.toBeInTheDocument()
    const before = mock.controls.db.words.find((w) => w.id === seedIds.word('cat'))?.audio?.dataUrl
    await user().upload(screen.getByLabelText('Choose the audio of cat file'), new File(['other-bytes'], 'b.wav', { type: 'audio/wav' }))
    await waitFor(() => expect(onChanged).toHaveBeenCalledTimes(1))
    expect(mock.controls.db.words.find((w) => w.id === seedIds.word('cat'))?.audio?.dataUrl).not.toBe(before)
  })

  it('removes the audio after a confirmation, reports it and moves focus to the upload button', async () => {
    const { mock, onChanged } = await open({ withAudio: true })
    await userEvent.click(await (await audioSection()).findByRole('button', { name: 'Remove audio' }))
    const confirm = within(await screen.findByRole('alertdialog', { name: 'Remove the audio of "cat"?' }))
    await userEvent.click(confirm.getByRole('button', { name: 'Remove' }))
    expect(await screen.findByText('Audio removed')).toBeInTheDocument()
    expect(mock.controls.db.words.find((w) => w.id === seedIds.word('cat'))?.audio).toBeNull()
    expect(onChanged).toHaveBeenCalledTimes(1)
    await waitFor(async () => expect((await audioSection()).getByRole('button', { name: /^(Replace|Upload) audio$/ })).toHaveFocus())
  })

  it('does nothing when the confirmation is cancelled', async () => {
    const { mock, onChanged } = await open({ withAudio: true })
    await userEvent.click(await (await audioSection()).findByRole('button', { name: 'Remove audio' }))
    await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Cancel' }))
    expect(mock.controls.db.words.find((w) => w.id === seedIds.word('cat'))?.audio).not.toBeNull()
    expect(onChanged).not.toHaveBeenCalled()
  })

  it('refuses a file of another type or over 5 MB before sending anything, and says why', async () => {
    const { mock, onChanged } = await open()
    const upload = jest.spyOn(mock.api.words, 'uploadAudio')
    await user().upload(await screen.findByLabelText('Choose the audio of cat file'), new File(['x'], 'a.flac', { type: 'audio/flac' }))
    expect(await (await audioSection()).findByRole('alert')).toHaveTextContent('"a.flac" is not an MP3, WAV, OGG or WebM audio file.')
    await user().upload(screen.getByLabelText('Choose the audio of cat file'), new File([new Uint8Array(5 * 1024 * 1024 + 1)], 'big.mp3', { type: 'audio/mpeg' }))
    expect(await (await audioSection()).findByRole('alert')).toHaveTextContent('"big.mp3" is larger than 5 MB.')
    expect(upload).not.toHaveBeenCalled()
    expect(onChanged).not.toHaveBeenCalled()
  })

  it.each([
    [413, 'File too large: the limit is 5 MB'],
    [415, 'Unsupported file type "audio/mpeg": use MP3, WAV, OGG or WebM'],
  ])('shows the server’s %s message and changes nothing', async (status, message) => {
    const { mock, onChanged } = await open()
    jest.spyOn(mock.api.words, 'uploadAudio').mockRejectedValueOnce(new ApiError(message, status))
    await user().upload(await screen.findByLabelText('Choose the audio of cat file'), mp3())
    expect(await (await audioSection()).findByRole('alert')).toHaveTextContent(message)
    expect(onChanged).not.toHaveBeenCalled()
  })

  it('shows a failed removal and keeps the audio', async () => {
    const { mock, onChanged } = await open({ withAudio: true })
    jest.spyOn(mock.api.words, 'removeAudio').mockRejectedValueOnce(new Error('boom'))
    await userEvent.click(await (await audioSection()).findByRole('button', { name: 'Remove audio' }))
    await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Remove' }))
    expect(await (await audioSection()).findByRole('alert')).toHaveTextContent('boom')
    expect(onChanged).not.toHaveBeenCalled()
  })

  it('works for syllables and sentences too', async () => {
    for (const type of ['syllable', 'sentence'] as const satisfies readonly AssetType[]) {
      const mock = createMockApi({ signedInAs: 'user' })
      const id = (type === 'syllable' ? (await mock.api.syllables.list('en'))[0] : (await mock.api.sentences.list('en'))[0])?.id ?? ''
      const asset = await mock.api.library.asset(id)
      const onChanged = jest.fn()
      const view = renderForm(() => <AssetAudio asset={asset} editable onChanged={onChanged} />, { mock })
      await user().upload(await screen.findByLabelText(`Choose the audio of ${asset.text} file`), mp3())
      await waitFor(() => expect(onChanged).toHaveBeenCalled())
      expect(JSON.stringify(type === 'syllable' ? mock.controls.db.syllables : mock.controls.db.sentences)).toContain('data:audio/mpeg')
      view.unmount()
    }
  })

  it('shows a contributor no upload, replace or remove', async () => {
    await open({ withAudio: false, role: 'contributor' })
    await screen.findByText('No audio yet')
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })

  it('keeps one action at a time: the button is aria-disabled while uploading', async () => {
    const { mock } = await open()
    const real = mock.api.words.uploadAudio
    let release: () => void = () => undefined
    const gate = new Promise<void>((resolve) => (release = resolve))
    jest.spyOn(mock.api.words, 'uploadAudio').mockImplementation(async (id, f) => {
      await gate
      return real(id, f)
    })
    await user().upload(await screen.findByLabelText('Choose the audio of cat file'), mp3())
    expect(await screen.findByText('Uploading…')).toBeInTheDocument()
    expect((await audioSection()).getByRole('button', { name: 'Upload audio' })).toHaveAttribute('aria-disabled', 'true')
    release()
    await screen.findByText('Audio saved')
  })

  it('has no accessibility violations', async () => {
    const view = await open({ withAudio: true })
    await (await audioSection()).findByRole('button', { name: 'Replace audio' })
    expect(await axe(view.container)).toHaveNoViolations()
  })
})
