import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'jest-axe'

import type { Role } from '@/shared/api'
import { createMockApi } from '@/shared/api/mock/createMockApi'
import { seedIds } from '@/shared/api/mock/seed'
import { renderSection } from '@/test/renderSection'

import { BothHost, SoundsHost } from './testHosts'

const routes = [{ path: '/graphemes/:id', element: <SoundsHost /> }]
const open = (letter: string, role: Role = 'user', mock = createMockApi({ signedInAs: role })) =>
  renderSection(routes, { url: `/graphemes/${seedIds.grapheme(letter)}`, role, mock })
const sounds = async () => within(await screen.findByRole('region', { name: 'Sounds' }))
const mp3 = new File(['id3'], 'k.mp3', { type: 'audio/mpeg' })
const user = () => userEvent.setup({ applyAccept: false })
const soundNames = (card: ReturnType<typeof within>) =>
  card.getAllByRole('listitem').map((li: HTMLElement) => li.getAttribute('aria-label'))

describe('SoundsSection (spec 007, US3)', () => {
  afterEach(() => jest.restoreAllMocks())

  it('lists the grapheme’s sounds in order with their phoneme and audio state', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    const k = await mock.api.phonemes.create({ languageCode: 'en', label: '/ŋ/', ipa: 'ŋ' })
    await mock.api.graphemes.addSound(seedIds.grapheme('c'), k.id)
    open('c', 'user', mock)
    const card = await sounds()
    expect(soundNames(card)).toEqual(['Sound /k/ [k]', 'Sound /ŋ/ [ŋ]'])
    expect(card.getAllByText('No audio')).toHaveLength(2)
  })

  it('adds an existing phoneme the grapheme does not have yet', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    await mock.api.phonemes.create({ languageCode: 'en', label: '/θ/' })
    open('c', 'user', mock)
    const card = await sounds()
    const select = await card.findByLabelText('Phoneme')
    // "c" is already a sound of "c", so it isn't offered.
    expect(within(select).queryByRole('option', { name: '/k/ [k]' })).not.toBeInTheDocument()
    await userEvent.selectOptions(select, '/θ/')
    await userEvent.click(card.getByRole('button', { name: 'Add sound' }))
    await waitFor(() => expect(soundNames(card)).toEqual(['Sound /k/ [k]', 'Sound /θ/']))
  })

  it('creates a phoneme inline, with an optional IPA, and adds it', async () => {
    const { controls } = open('c')
    const card = await sounds()
    await userEvent.type(card.getByLabelText('New phoneme label'), ' /θ/ ')
    await userEvent.type(card.getByLabelText('IPA (optional)'), 'θ')
    await userEvent.click(card.getByRole('button', { name: 'Create phoneme and add' }))
    await waitFor(() => expect(soundNames(card)).toEqual(['Sound /k/ [k]', 'Sound /θ/ [θ]']))
    expect(controls.db.phonemes.find((p) => p.label === '/θ/')).toMatchObject({ languageCode: 'en', ipa: 'θ' })
    expect(card.getByLabelText('New phoneme label')).toHaveValue('')
  })

  it('keeps a phoneme it created selected when adding it as a sound fails, so a retry works (T023)', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    const create = jest.spyOn(mock.api.phonemes, 'create')
    jest.spyOn(mock.api.graphemes, 'addSound').mockRejectedValueOnce(new Error('Gateway timeout'))
    open('c', 'user', mock)
    const card = await sounds()
    await userEvent.type(card.getByLabelText('New phoneme label'), '/θ/')
    await userEvent.click(card.getByRole('button', { name: 'Create phoneme and add' }))
    expect(await card.findByRole('alert')).toHaveTextContent('Gateway timeout')
    expect(card.getByLabelText('New phoneme label')).toHaveValue('')
    await waitFor(() => expect(within(card.getByLabelText('Phoneme')).getByRole('option', { name: '/θ/', selected: true })).toBeInTheDocument())
    await userEvent.click(card.getByRole('button', { name: 'Add sound' }))
    await waitFor(() => expect(soundNames(card)).toEqual(['Sound /k/ [k]', 'Sound /θ/']))
    expect(create).toHaveBeenCalledTimes(1)
  })

  it('offers to try again when the phonemes fail to load (T026)', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    jest.spyOn(mock.api.phonemes, 'list').mockRejectedValueOnce(new Error('Gateway timeout'))
    open('c', 'user', mock)
    const card = await sounds()
    expect(await card.findByText("Couldn't load the phonemes: Gateway timeout")).toBeInTheDocument()
    await userEvent.click(card.getByRole('button', { name: 'Try again to load the phonemes' }))
    expect(await card.findByLabelText('Phoneme')).toBeInTheDocument()
  })

  it('requires a label for a new phoneme', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    const create = jest.spyOn(mock.api.phonemes, 'create')
    open('c', 'user', mock)
    const card = await sounds()
    await userEvent.click(card.getByRole('button', { name: 'Create phoneme and add' }))
    expect(card.getByLabelText('New phoneme label')).toHaveAccessibleDescription('A label is required.')
    expect(create).not.toHaveBeenCalled()
  })

  it('shows the server’s conflict message for a label the language already has', async () => {
    open('c')
    const card = await sounds()
    await userEvent.type(card.getByLabelText('New phoneme label'), '/a/')
    await userEvent.click(card.getByRole('button', { name: 'Create phoneme and add' }))
    expect(await card.findByRole('alert')).toHaveTextContent('Phoneme "/a/" already exists in this language')
    expect(soundNames(card)).toEqual(['Sound /k/ [k]'])
  })

  it('removes a sound after confirmation, and keeps it when cancelled', async () => {
    open('z')
    const card = await sounds()
    await userEvent.click(card.getByRole('button', { name: 'Remove sound z (/z/)' }))
    await userEvent.click(within(await screen.findByRole('alertdialog', { name: 'Remove the sound z (/z/)?' })).getByRole('button', { name: 'Cancel' }))
    expect(soundNames(card)).toEqual(['Sound /z/ [z]'])
    await userEvent.click(card.getByRole('button', { name: 'Remove sound z (/z/)' }))
    await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Remove' }))
    expect(await card.findByText('No sounds yet — add one below.')).toBeInTheDocument()
    // The removed sound took its focused button with it: focus is on the section's heading (T024).
    expect(card.getByRole('heading', { name: 'Sounds' })).toHaveFocus()
  })

  it('moves focus to the sound\'s Upload button after removing its audio (T024)', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    await mock.api.graphemes.uploadSoundAudio(seedIds.grapheme('a'), seedIds.sound('a'), mp3)
    open('a', 'user', mock)
    const card = await sounds()
    await userEvent.click(await card.findByRole('button', { name: 'Remove audio of a (/a/)' }))
    await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Remove' }))
    await waitFor(() => expect(card.getByRole('button', { name: 'Upload audio of a (/a/)' })).toHaveFocus())
  })

  it('shows the "in use" message (409) for a sound a word uses, and keeps it', async () => {
    // "d" is in the word "dog" and in no content (spec 013 seeds contents that reference other letters).
    open('d')
    const card = await sounds()
    await userEvent.click(card.getByRole('button', { name: 'Remove sound d (/d/)' }))
    await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Remove' }))
    expect(await card.findByRole('alert')).toHaveTextContent('This sound is used by 1 word (dog) and cannot be removed')
    expect(soundNames(card)).toEqual(['Sound /d/ [d]'])
  })

  it('uploads, plays, replaces and removes a sound’s audio', async () => {
    const play = jest.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined)
    const { controls } = open('a')
    const card = await sounds()
    await user().upload(card.getByLabelText('Choose the audio of a (/a/) file'), mp3)
    await userEvent.click(await card.findByRole('button', { name: 'Play audio of a (/a/)' }))
    expect(play).toHaveBeenCalledTimes(1)
    expect(controls.db.sounds.find((s) => s.id === seedIds.sound('a'))?.audio?.type).toBe('audio/mpeg')
    await user().upload(card.getByLabelText('Choose the audio of a (/a/) file'), new File(['o'], 'a.ogg', { type: 'audio/ogg' }))
    await waitFor(() => expect(controls.db.sounds.find((s) => s.id === seedIds.sound('a'))?.audio?.type).toBe('audio/ogg'))
    await userEvent.click(card.getByRole('button', { name: 'Remove audio of a (/a/)' }))
    await userEvent.click(within(await screen.findByRole('alertdialog', { name: 'Remove the audio of a (/a/)?' })).getByRole('button', { name: 'Remove' }))
    expect(await card.findByText('No audio')).toBeInTheDocument()
  })

  it('asks for the audio at a new address after each change, so the browser cache is bypassed', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    const url = jest.spyOn(mock.api.graphemes, 'soundAudioUrl')
    open('a', 'user', mock)
    const card = await sounds()
    await user().upload(card.getByLabelText('Choose the audio of a (/a/) file'), mp3)
    await card.findByRole('button', { name: 'Play audio of a (/a/)' })
    const first = url.mock.lastCall?.[2]
    await user().upload(card.getByLabelText('Choose the audio of a (/a/) file'), mp3)
    await waitFor(() => expect(url.mock.lastCall?.[2]).not.toBe(first))
  })

  it('uses the answers of uploads, removals and additions instead of reading the grapheme again (T020)', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    const get = jest.spyOn(mock.api.graphemes, 'get')
    await mock.api.phonemes.create({ languageCode: 'en', label: '/ʃ/' })
    // "b" is in no word and no content, so its sounds can be removed.
    open('b', 'user', mock)
    const card = await sounds()
    await card.findByLabelText('Phoneme')
    const loads = get.mock.calls.length
    await user().upload(card.getByLabelText('Choose the audio of b (/b/) file'), mp3)
    await card.findByRole('button', { name: 'Play audio of b (/b/)' })
    await userEvent.click(card.getByRole('button', { name: 'Remove audio of b (/b/)' }))
    await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Remove' }))
    await card.findByText('No audio')
    await userEvent.selectOptions(card.getByLabelText('Phoneme'), '/ʃ/')
    await userEvent.click(card.getByRole('button', { name: 'Add sound' }))
    await waitFor(() => expect(soundNames(card)).toEqual(['Sound /b/ [b]', 'Sound /ʃ/']))
    await userEvent.click(card.getByRole('button', { name: 'Remove sound b (/ʃ/)' }))
    await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Remove' }))
    await waitFor(() => expect(soundNames(card)).toEqual(['Sound /b/ [b]']))
    expect(get).toHaveBeenCalledTimes(loads)
  })

  it('keeps a sound added while another sound\'s audio upload was in flight (T029)', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    await mock.api.phonemes.create({ languageCode: 'en', label: '/ʃ/' })
    const real = mock.api.graphemes.uploadSoundAudio
    let release: () => void = () => undefined
    const gate = new Promise<void>((resolve) => (release = resolve))
    jest.spyOn(mock.api.graphemes, 'uploadSoundAudio').mockImplementation(async (...args) => {
      await gate
      return real(...args)
    })
    open('a', 'user', mock)
    const card = await sounds()
    await user().upload(card.getByLabelText('Choose the audio of a (/a/) file'), mp3)
    expect(card.getByText('Uploading…')).toBeInTheDocument()
    await userEvent.selectOptions(await card.findByLabelText('Phoneme'), '/ʃ/')
    await userEvent.click(card.getByRole('button', { name: 'Add sound' }))
    await waitFor(() => expect(soundNames(card)).toEqual(['Sound /a/ [æ]', 'Sound /ʃ/']))
    release()
    await card.findByRole('button', { name: 'Play audio of a (/a/)' })
    expect(soundNames(card)).toEqual(['Sound /a/ [æ]', 'Sound /ʃ/'])
  })

  it('keeps a sound added while an image removal was in flight (T029)', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    await mock.api.phonemes.create({ languageCode: 'en', label: '/ʃ/' })
    await mock.api.graphemes.uploadImage(seedIds.grapheme('a'), new File(['p'], 'a.png', { type: 'image/png' }))
    const real = mock.api.graphemes.removeImage
    let release: () => void = () => undefined
    const gate = new Promise<void>((resolve) => (release = resolve))
    jest.spyOn(mock.api.graphemes, 'removeImage').mockImplementation(async (...args) => {
      await gate
      return real(...args)
    })
    renderSection([{ path: '/graphemes/:id', element: <BothHost /> }], { url: `/graphemes/${seedIds.grapheme('a')}`, role: 'user', mock })
    const card = await sounds()
    const image = within(screen.getByRole('region', { name: 'Image' }))
    await userEvent.click(await image.findByRole('button', { name: 'Remove image of "a"' }))
    await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Remove' }))
    await userEvent.selectOptions(await card.findByLabelText('Phoneme'), '/ʃ/')
    await userEvent.click(card.getByRole('button', { name: 'Add sound' }))
    await waitFor(() => expect(soundNames(card)).toEqual(['Sound /a/ [æ]', 'Sound /ʃ/']))
    release()
    expect(await image.findByText('No image')).toBeInTheDocument()
    expect(soundNames(card)).toEqual(['Sound /a/ [æ]', 'Sound /ʃ/'])
  })

  it('accepts WAV a browser labels audio/x-wav, stored as audio/wav', async () => {
    const { controls } = open('a')
    const card = await sounds()
    await user().upload(card.getByLabelText('Choose the audio of a (/a/) file'), new File(['RIFF'], 'a.wav', { type: 'audio/x-wav' }))
    await card.findByRole('button', { name: 'Play audio of a (/a/)' })
    expect(controls.db.sounds.find((s) => s.id === seedIds.sound('a'))?.audio?.type).toBe('audio/wav')
  })

  it('sends a note with the sound’s recording (Git Issue 39)', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    open('a', 'user', mock)
    const card = await sounds()
    const note = card.getByLabelText('Note about the audio of a (/a/) (optional)')
    await userEvent.type(note, 'less echo')
    await user().upload(card.getByLabelText('Choose the audio of a (/a/) file'), mp3)
    await card.findByRole('button', { name: 'Play audio of a (/a/)' })
    expect((await mock.api.library.audioVersions(seedIds.grapheme('a')))[0]?.note).toBe('less echo')
    await waitFor(() => expect(note).toHaveValue(''))
  })

  it('refuses audio of another type before uploading', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    const upload = jest.spyOn(mock.api.graphemes, 'uploadSoundAudio')
    open('a', 'user', mock)
    const card = await sounds()
    await user().upload(card.getByLabelText('Choose the audio of a (/a/) file'), new File(['f'], 'a.flac', { type: 'audio/flac' }))
    expect(card.getByRole('alert')).toHaveTextContent('"a.flac" is not an MP3, WAV, OGG or WebM audio file.')
    expect(upload).not.toHaveBeenCalled()
  })

  it('lets contributors play audio but change nothing', async () => {
    const play = jest.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined)
    const mock = createMockApi({ signedInAs: 'user' })
    await mock.api.graphemes.uploadSoundAudio(seedIds.grapheme('a'), seedIds.sound('a'), mp3)
    mock.controls.signInAs('contributor')
    open('a', 'contributor', mock)
    const card = await sounds()
    await userEvent.click(await card.findByRole('button', { name: 'Play audio of a (/a/)' }))
    expect(play).toHaveBeenCalled()
    expect(card.queryByRole('button', { name: /Remove|Replace|Upload|Add|Create/ })).not.toBeInTheDocument()
    expect(card.queryByRole('heading', { name: 'Add a sound' })).not.toBeInTheDocument()
  })

  it('has no axe violations', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    await mock.api.graphemes.uploadSoundAudio(seedIds.grapheme('c'), seedIds.sound('c'), mp3)
    const { container } = open('c', 'user', mock)
    const card = await sounds()
    await card.findByLabelText('Phoneme')
    expect(await axe(container)).toHaveNoViolations()
  })
})
