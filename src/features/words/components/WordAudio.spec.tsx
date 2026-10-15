import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'jest-axe'

import { ApiError, type Role } from '@/shared/api'
import { createMockApi } from '@/shared/api/mock/createMockApi'
import { seedIds } from '@/shared/api/mock/seed'
import { renderSection } from '@/test/renderSection'

import { WordDetailPage } from './WordDetailPage'

const DOG = seedIds.word('dog')
const routes = [
  { path: '/words/new', element: <WordDetailPage /> },
  { path: '/words/:id', element: <WordDetailPage /> },
]
const open = (role: Role = 'user', mock = createMockApi({ signedInAs: role }), url = `/words/${DOG}`) => renderSection(routes, { url, role, mock })
const audioCard = async () => within(await screen.findByRole('region', { name: 'Audio' }))
const mp3 = new File(['id3'], 'dog.mp3', { type: 'audio/mpeg' })
const user = () => userEvent.setup({ applyAccept: false })

describe('WordAudio (spec 007, US4)', () => {
  afterEach(() => jest.restoreAllMocks())

  it('uploads, plays, replaces and removes the word’s audio', async () => {
    const play = jest.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined)
    const { controls } = open()
    const card = await audioCard()
    expect(card.getByText('No audio')).toBeInTheDocument()
    await user().upload(card.getByLabelText('Choose the audio of "dog" file'), mp3)
    await userEvent.click(await card.findByRole('button', { name: 'Play audio of "dog"' }))
    expect(play).toHaveBeenCalledTimes(1)
    expect(screen.getByText('Audio saved')).toBeInTheDocument()
    await user().upload(card.getByLabelText('Choose the audio of "dog" file'), new File(['w'], 'dog.wav', { type: 'audio/wav' }))
    await waitFor(() => expect(controls.db.words.find((w) => w.id === DOG)?.audio?.type).toBe('audio/wav'))
    await userEvent.click(card.getByRole('button', { name: 'Remove audio of "dog"' }))
    await userEvent.click(within(await screen.findByRole('alertdialog', { name: 'Remove the audio of "dog"?' })).getByRole('button', { name: 'Remove' }))
    expect(await card.findByText('No audio')).toBeInTheDocument()
    expect(controls.db.words.find((w) => w.id === DOG)?.audio).toBeNull()
  })

  it('uses the uploaded word the server answers, without reading it again (T020)', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    const get = jest.spyOn(mock.api.words, 'get')
    open('user', mock)
    const card = await audioCard()
    const loads = get.mock.calls.length
    await user().upload(card.getByLabelText('Choose the audio of "dog" file'), new File(['w'], 'dog.webm', { type: 'video/webm' }))
    await card.findByRole('button', { name: 'Play audio of "dog"' })
    await userEvent.click(card.getByRole('button', { name: 'Remove audio of "dog"' }))
    await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Remove' }))
    await card.findByText('No audio')
    expect(get).toHaveBeenCalledTimes(loads)
  })

  it('keeps a rename saved while the audio upload was in flight (T029)', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    const real = mock.api.words.uploadAudio
    let release: () => void = () => undefined
    const gate = new Promise<void>((resolve) => (release = resolve))
    jest.spyOn(mock.api.words, 'uploadAudio').mockImplementation(async (...args) => {
      await gate
      return real(...args)
    })
    open('user', mock)
    const card = await audioCard()
    await user().upload(card.getByLabelText('Choose the audio of "dog" file'), mp3)
    const region = within(screen.getByRole('region', { name: 'Word "dog"' }))
    await userEvent.clear(region.getByLabelText('Text'))
    await userEvent.type(region.getByLabelText('Text'), 'dogs')
    await userEvent.click(region.getByRole('button', { name: 'Save' }))
    expect(await screen.findByRole('region', { name: 'Word "dogs"' })).toBeInTheDocument()
    release()
    expect(await card.findByRole('button', { name: 'Play audio of "dogs"' })).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Word "dogs"' })).toBeInTheDocument()
  })

  it('keeps a rename saved while the audio removal was in flight (T029)', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    await mock.api.words.uploadAudio(DOG, mp3)
    const real = mock.api.words.removeAudio
    let release: () => void = () => undefined
    const gate = new Promise<void>((resolve) => (release = resolve))
    jest.spyOn(mock.api.words, 'removeAudio').mockImplementation(async (...args) => {
      await gate
      return real(...args)
    })
    open('user', mock)
    const card = await audioCard()
    await userEvent.click(await card.findByRole('button', { name: 'Remove audio of "dog"' }))
    await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Remove' }))
    const region = within(screen.getByRole('region', { name: 'Word "dog"' }))
    await userEvent.clear(region.getByLabelText('Text'))
    await userEvent.type(region.getByLabelText('Text'), 'dogs')
    await userEvent.click(region.getByRole('button', { name: 'Save' }))
    expect(await screen.findByRole('region', { name: 'Word "dogs"' })).toBeInTheDocument()
    release()
    expect(await card.findByText('No audio')).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Word "dogs"' })).toBeInTheDocument()
  })

  it('asks for the audio at a new address after each change', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    const url = jest.spyOn(mock.api.words, 'audioUrl')
    open('user', mock)
    const card = await audioCard()
    await user().upload(card.getByLabelText('Choose the audio of "dog" file'), mp3)
    await card.findByRole('button', { name: 'Play audio of "dog"' })
    const first = url.mock.lastCall?.[1]
    await user().upload(card.getByLabelText('Choose the audio of "dog" file'), mp3)
    await waitFor(() => expect(url.mock.lastCall?.[1]).not.toBe(first))
  })

  it('refuses a wrong type or a file over 5 MB before uploading, and shows the server’s refusal', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    const upload = jest.spyOn(mock.api.words, 'uploadAudio')
    open('user', mock)
    const card = await audioCard()
    await user().upload(card.getByLabelText('Choose the audio of "dog" file'), new File(['v'], 'dog.mp4', { type: 'video/mp4' }))
    expect(card.getByRole('alert')).toHaveTextContent('"dog.mp4" is not an MP3, WAV, OGG or WebM audio file.')
    await user().upload(card.getByLabelText('Choose the audio of "dog" file'), new File(['x'.repeat(5 * 1024 * 1024 + 1)], 'big.mp3', { type: 'audio/mpeg' }))
    expect(card.getByRole('alert')).toHaveTextContent('"big.mp3" is larger than 5 MB.')
    expect(upload).not.toHaveBeenCalled()
    upload.mockRejectedValueOnce(new ApiError('File too large: the limit is 5 MB', 413))
    await user().upload(card.getByLabelText('Choose the audio of "dog" file'), mp3)
    expect(await card.findByRole('alert')).toHaveTextContent('File too large: the limit is 5 MB')
  })

  it('offers no audio until the word is saved', async () => {
    open('user', createMockApi({ signedInAs: 'user' }), '/words/new')
    await screen.findByRole('region', { name: 'New word' })
    expect(screen.queryByRole('region', { name: 'Audio' })).not.toBeInTheDocument()
  })

  it('lets contributors play the audio but change nothing', async () => {
    const play = jest.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined)
    const mock = createMockApi({ signedInAs: 'user' })
    await mock.api.words.uploadAudio(DOG, mp3)
    mock.controls.signInAs('contributor')
    open('contributor', mock)
    const card = await audioCard()
    await userEvent.click(await card.findByRole('button', { name: 'Play audio of "dog"' }))
    expect(play).toHaveBeenCalled()
    expect(card.queryByRole('button', { name: /Replace|Remove|Upload/ })).not.toBeInTheDocument()
  })

  it('has no axe violations with audio', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    await mock.api.words.uploadAudio(DOG, mp3)
    const { container } = open('user', mock)
    await (await audioCard()).findByRole('button', { name: 'Play audio of "dog"' })
    expect(await axe(container)).toHaveNoViolations()
  })
})
