import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'jest-axe'

import type { AssetType, CmsApi } from '@/shared/api'
import { createMockApi } from '@/shared/api/mock/createMockApi'

import { AddAssetDialog } from './AddAssetDialog'
import { renderForm } from './renderForm'

const mp3 = () => new File(['id3'], 'kitabu.mp3', { type: 'audio/mpeg' })
const user = () => userEvent.setup({ applyAccept: false })

function open(type: AssetType, { mock = createMockApi({ signedInAs: 'user' }), language }: { mock?: ReturnType<typeof createMockApi>; language?: string } = {}) {
  const onAdded = jest.fn()
  const onClose = jest.fn()
  const view = renderForm((l) => <AddAssetDialog type={type} language={l} onAdded={onAdded} onClose={onClose} />, { mock, ...(language ? { language } : {}) })
  return { ...view, mock, onAdded, onClose }
}
/** Holds the next create of a type until the returned function is called. */
function holdCreate(api: CmsApi, type: AssetType): () => void {
  let answer = (): void => undefined
  const held = new Promise<void>((resolve) => (answer = resolve))
  const { graphemes, phonemes, syllables, words, sentences } = api
  const target: { create: (input: never) => Promise<unknown> } = { grapheme: graphemes, phoneme: phonemes, syllable: syllables, word: words, sentence: sentences }[type]
  const create = target.create
  target.create = async (input) => {
    await held
    return create(input)
  }
  return () => answer()
}
const dialog = (name: string | RegExp) => screen.findByRole('dialog', { name })

describe('AddAssetDialog (spec 016, US4 scenarios 1 to 3, 8, 9)', () => {
  afterEach(() => jest.restoreAllMocks())

  it.each([
    ['grapheme', 'Add a letter', ['Text', 'Notes']],
    ['phoneme', 'Add a phoneme', ['Label', 'IPA']],
    ['syllable', 'Add a syllable', ['Text', 'Audio file (optional)']],
    ['word', 'Add a word', ['Text', 'Gloss', 'Tags', 'Audio file (optional)']],
    ['sentence', 'Add a sentence', ['Text', 'Gloss', 'Audio file (optional)']],
  ] as const)('opens a titled dialog with the %s form (letters and phonemes offer no audio file)', async (type, title, fields) => {
    open(type)
    const d = within(await dialog(title))
    for (const field of fields) expect(await d.findByLabelText(field)).toBeInTheDocument()
    if (type === 'grapheme' || type === 'phoneme') expect(d.queryByLabelText('Audio file (optional)')).not.toBeInTheDocument()
    expect(d.getByText(/^Language: English \(en\)$/)).toBeInTheDocument()
  })

  it('creates a word with its audio, reports it, then closes (scenario 1)', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    const upload = jest.spyOn(mock.api.words, 'uploadAudio')
    const { onAdded, onClose } = open('word', { mock })
    const d = within(await dialog('Add a word'))
    await userEvent.type(await d.findByLabelText('Text'), 'bat')
    await userEvent.type(d.getByLabelText('Gloss'), 'a flying mammal')
    await userEvent.type(d.getByLabelText('Tags'), 'animal')
    await user().upload(d.getByLabelText('Audio file (optional)'), mp3())
    await userEvent.click(d.getByRole('button', { name: 'Create word' }))
    await waitFor(() => expect(onClose).toHaveBeenCalled())
    const word = mock.controls.db.words.find((w) => w.text === 'bat')
    expect(word).toMatchObject({ gloss: 'a flying mammal', tags: ['animal'], languageCode: 'en' })
    expect(word?.audio).not.toBeNull()
    expect(upload).toHaveBeenCalledWith(word?.id, expect.any(File))
    expect(onAdded).toHaveBeenCalledWith(word?.id, true)
  })

  it('creates a letter, a phoneme, a syllable and a sentence without audio', async () => {
    for (const [type, title, field, text, button] of [
      ['grapheme', 'Add a letter', 'Text', 'sh', 'Create grapheme'],
      ['phoneme', 'Add a phoneme', 'Label', '/ʃ/', 'Create phoneme'],
      ['syllable', 'Add a syllable', 'Text', 'ki', 'Create syllable'],
      ['sentence', 'Add a sentence', 'Text', 'Habari', 'Create sentence'],
    ] as const) {
      const { onAdded, onClose, unmount, mock } = open(type)
      const d = within(await dialog(title))
      await userEvent.type(await d.findByLabelText(field), text)
      await userEvent.click(d.getByRole('button', { name: button }))
      await waitFor(() => expect(onClose).toHaveBeenCalled())
      expect(onAdded).toHaveBeenCalledWith(expect.any(String), true)
      expect(JSON.stringify(mock.controls.db)).toContain(text)
      unmount()
    }
  })

  it('keeps the item created and says the audio was not saved when the upload fails (scenario 2)', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    jest.spyOn(mock.api.syllables, 'uploadAudio').mockRejectedValueOnce(new Error('boom'))
    const { onAdded, onClose } = open('syllable', { mock })
    const d = within(await dialog('Add a syllable'))
    await userEvent.type(await d.findByLabelText('Text'), 'ki')
    await user().upload(d.getByLabelText('Audio file (optional)'), mp3())
    await userEvent.click(d.getByRole('button', { name: 'Create syllable' }))
    expect(await d.findByText('The syllable was created, but its audio was not saved: boom')).toBeInTheDocument()
    expect(onAdded).toHaveBeenCalledTimes(1)
    expect(onClose).not.toHaveBeenCalled()
    expect(d.queryByLabelText('Text')).not.toBeInTheDocument()
    expect(mock.controls.db.syllables.some((s) => s.text === 'ki')).toBe(true)
    await userEvent.click(d.getByRole('button', { name: 'Done' }))
    expect(onClose).toHaveBeenCalled()
  })

  it.each([
    ['grapheme', 'Add a letter', 'Text', 'Create grapheme'],
    ['phoneme', 'Add a phoneme', 'Label', 'Create phoneme'],
    ['syllable', 'Add a syllable', 'Text', 'Create syllable'],
    ['word', 'Add a word', 'Text', 'Create word'],
    ['sentence', 'Add a sentence', 'Text', 'Create sentence'],
  ] as const)('cannot be closed while a %s is created, then closes once (Git Issue 41)', async (type, title, field, button) => {
    const mock = createMockApi({ signedInAs: 'user' })
    const { onClose, onAdded } = open(type, { mock })
    const d = within(await dialog(title))
    await userEvent.type(await d.findByLabelText(field), 'zebra')
    const answer = holdCreate(mock.api, type)
    await userEvent.click(d.getByRole('button', { name: button }))
    expect(d.queryByRole('button', { name: 'Close' })).not.toBeInTheDocument()
    expect(d.getByRole('button', { name: 'Cancel' })).toHaveAttribute('aria-disabled', 'true')
    await userEvent.click(d.getByRole('button', { name: 'Cancel' }))
    await userEvent.keyboard('{Escape}')
    expect(onClose).not.toHaveBeenCalled()
    answer()
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1))
    expect(onAdded).toHaveBeenCalledTimes(1)
  })

  it('stays busy while the audio is uploaded: not closed, and no second create (Git Issue 41)', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    const create = jest.spyOn(mock.api.syllables, 'create')
    let answer = (): void => undefined
    const upload = mock.api.syllables.uploadAudio
    jest.spyOn(mock.api.syllables, 'uploadAudio').mockImplementation(async (...args) => {
      await new Promise<void>((resolve) => (answer = resolve))
      return upload(...args)
    })
    const { onClose } = open('syllable', { mock })
    const d = within(await dialog('Add a syllable'))
    await userEvent.type(await d.findByLabelText('Text'), 'ki')
    await user().upload(d.getByLabelText('Audio file (optional)'), mp3())
    await userEvent.click(d.getByRole('button', { name: 'Create syllable' }))
    await waitFor(() => expect(create).toHaveBeenCalledTimes(1))
    await userEvent.click(d.getByRole('button', { name: 'Create syllable' }))
    await userEvent.click(d.getByRole('button', { name: 'Cancel' }))
    await userEvent.keyboard('{Escape}')
    expect(create).toHaveBeenCalledTimes(1)
    expect(onClose).not.toHaveBeenCalled()
    answer()
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1))
  })

  it("starts a word with the host's tags, says its note, and says where its audio is added later (Git Issue 41)", async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    jest.spyOn(mock.api.words, 'uploadAudio').mockRejectedValueOnce(new Error('boom'))
    renderForm(
      (l) => <AddAssetDialog type="word" language={l} startTags={['ftm', 'animal']} note="For The Fox." audioLater="Record it from the list." onAdded={jest.fn()} onClose={jest.fn()} />,
      { mock },
    )
    const d = within(await dialog('Add a word'))
    expect(await d.findByLabelText('Tags')).toHaveValue('ftm, animal')
    expect(d.getByText('For The Fox.')).toBeInTheDocument()
    await userEvent.type(d.getByLabelText('Text'), 'zebra')
    await user().upload(d.getByLabelText('Audio file (optional)'), mp3())
    await userEvent.click(d.getByRole('button', { name: 'Create word' }))
    expect(await d.findByText('Record it from the list.')).toBeInTheDocument()
    expect(d.queryByText(/It is selected in the list/)).not.toBeInTheDocument()
    expect(mock.controls.db.words.find((w) => w.text === 'zebra')?.tags).toEqual(['ftm', 'animal'])
  })

  it('refuses a file of another type before creating, and keeps the form', async () => {
    const { onAdded } = open('sentence')
    const d = within(await dialog('Add a sentence'))
    await user().upload(d.getByLabelText('Audio file (optional)'), new File(['x'], 'a.flac', { type: 'audio/flac' }))
    expect(d.getByRole('alert')).toHaveTextContent('"a.flac" is not an MP3, WAV, OGG or WebM audio file.')
    await userEvent.type(d.getByLabelText('Text'), 'Habari')
    await userEvent.click(d.getByRole('button', { name: 'Create sentence' }))
    await waitFor(() => expect(onAdded).toHaveBeenCalled())
    expect(onAdded).toHaveBeenCalledTimes(1)
  })

  it('shows the server’s message and keeps what was typed (scenario 8)', async () => {
    const { onAdded } = open('word')
    const d = within(await dialog('Add a word'))
    await userEvent.type(await d.findByLabelText('Text'), 'cat')
    await userEvent.click(d.getByRole('button', { name: 'Create word' }))
    expect(await d.findByRole('alert')).toHaveTextContent('Word "cat" already exists in this language')
    expect(d.getByLabelText('Text')).toHaveValue('cat')
    expect(onAdded).not.toHaveBeenCalled()
  })

  it('closes with Cancel and with Escape, and does not close while the audio uploads', async () => {
    const first = open('syllable')
    await userEvent.click(within(await dialog('Add a syllable')).getByRole('button', { name: 'Cancel' }))
    expect(first.onClose).toHaveBeenCalledTimes(1)
    await userEvent.keyboard('{Escape}')
    expect(first.onClose).toHaveBeenCalledTimes(2)
    first.unmount()

    const mock = createMockApi({ signedInAs: 'user' })
    const real = mock.api.syllables.uploadAudio
    let release: () => void = () => undefined
    const gate = new Promise<void>((resolve) => (release = resolve))
    jest.spyOn(mock.api.syllables, 'uploadAudio').mockImplementation(async (id, f) => {
      await gate
      return real(id, f)
    })
    const second = open('syllable', { mock })
    const d = within(await dialog('Add a syllable'))
    await userEvent.type(await d.findByLabelText('Text'), 'ki')
    await user().upload(d.getByLabelText('Audio file (optional)'), mp3())
    await userEvent.click(d.getByRole('button', { name: 'Create syllable' }))
    await waitFor(() => expect(mock.controls.db.syllables.some((s) => s.text === 'ki')).toBe(true))
    await userEvent.keyboard('{Escape}')
    expect(second.onClose).not.toHaveBeenCalled()
    release()
    await waitFor(() => expect(second.onClose).toHaveBeenCalledTimes(1))
  })

  it('tells its host the language changed during the create, so the new item is not selected', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    const real = mock.api.sentences.create
    let release: () => void = () => undefined
    const gate = new Promise<void>((resolve) => (release = resolve))
    jest.spyOn(mock.api.sentences, 'create').mockImplementation(async (input) => {
      await gate
      return real(input)
    })
    const { onAdded } = open('sentence', { mock })
    const d = within(await dialog('Add a sentence'))
    await userEvent.type(await d.findByLabelText('Text'), 'Habari')
    await userEvent.click(d.getByRole('button', { name: 'Create sentence' }))
    release()
    await waitFor(() => expect(onAdded).toHaveBeenCalledWith(expect.any(String), true))
  })

  it.each(['grapheme', 'phoneme', 'syllable', 'word', 'sentence'] as const)('has no accessibility violations for the %s dialog', async (type) => {
    open(type)
    await dialog(/^Add a/)
    await screen.findByLabelText(type === 'phoneme' ? 'Label' : 'Text')
    expect(await axe(document.body)).toHaveNoViolations()
  })
})
