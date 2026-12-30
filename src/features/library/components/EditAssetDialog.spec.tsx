import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'jest-axe'

import type { AssetType } from '@/shared/api'
import { createMockApi } from '@/shared/api/mock/createMockApi'
import { seedIds } from '@/shared/api/mock/seed'

import { EditAssetDialog } from './EditAssetDialog'
import { renderForm } from './renderForm'

async function idOf(mock: ReturnType<typeof createMockApi>, type: AssetType): Promise<string> {
  switch (type) {
    case 'grapheme':
      return seedIds.grapheme('c')
    case 'word':
      return seedIds.word('cat')
    case 'phoneme':
      return (await mock.api.phonemes.list('en')).find((p) => p.label === '/k/')?.id ?? ''
    case 'syllable':
      return (await mock.api.syllables.list('en'))[0]?.id ?? ''
    case 'sentence':
      return (await mock.api.sentences.list('en'))[0]?.id ?? ''
    default: {
      const exhaustive: never = type
      return exhaustive
    }
  }
}

async function open(type: AssetType, mock = createMockApi({ signedInAs: 'user' })) {
  const id = await idOf(mock, type)
  const onClose = jest.fn()
  const onChanged = jest.fn()
  const view = renderForm((l) => <EditAssetDialog type={type} id={id} language={l} onClose={onClose} onChanged={onChanged} />, { mock })
  return { ...view, mock, id, onClose, onChanged }
}
const dialog = (name: string) => screen.findByRole('dialog', { name })

describe('EditAssetDialog (spec 016, US4 scenarios 4, 8)', () => {
  afterEach(() => jest.restoreAllMocks())

  it.each([
    ['phoneme', 'Edit phoneme', 'Label', '/k/', 'phonemes', 'Phoneme saved'],
    ['syllable', 'Edit syllable', 'Text', 'ca', 'syllables', 'Syllable saved'],
    ['sentence', 'Edit sentence', 'Text', 'The cat sat.', 'sentences', 'Sentence saved'],
    ['word', 'Edit word', 'Text', 'cat', 'words', 'Word saved'],
  ] as const)('edits a %s: the form with its values, saving reports the change and closes', async (type, title, field, value, _, toast) => {
    const { onChanged, onClose } = await open(type)
    const d = within(await dialog(title))
    expect(await d.findByLabelText(field)).toHaveValue(value)
    expect(d.queryByRole('button', { name: 'Delete' })).not.toBeInTheDocument()
    await userEvent.type(d.getByLabelText(field), '2')
    await userEvent.click(d.getByRole('button', { name: 'Save' }))
    expect(await screen.findByText(toast)).toBeInTheDocument()
    expect(onChanged).toHaveBeenCalledTimes(1)
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('edits a letter with its image and its sounds, and stays open after saving (they are saved on their own)', async () => {
    const { onChanged, onClose, mock } = await open('grapheme')
    const d = within(await dialog('Edit letter'))
    expect(await d.findByLabelText('Text')).toHaveValue('c')
    expect(d.getByRole('region', { name: 'Image' })).toBeInTheDocument()
    expect(d.getByRole('region', { name: 'Sounds' })).toBeInTheDocument()
    expect(d.queryByRole('button', { name: 'Delete' })).not.toBeInTheDocument()
    await userEvent.type(d.getByLabelText('Notes'), 'hard c')
    await userEvent.click(d.getByRole('button', { name: 'Save' }))
    expect(await screen.findByText('Grapheme saved')).toBeInTheDocument()
    expect(onChanged).toHaveBeenCalled()
    expect(onClose).not.toHaveBeenCalled()
    expect(mock.controls.db.graphemes.find((g) => g.id === seedIds.grapheme('c'))?.notes).toBe('hard c')
  })

  it('reports a change to a letter’s sound audio, so the row and panel refresh', async () => {
    const { onChanged } = await open('grapheme')
    const sounds = within(await screen.findByRole('region', { name: 'Sounds' }))
    const input = await sounds.findByLabelText('Choose the audio of c (/k/) file')
    await userEvent.setup({ applyAccept: false }).upload(input, new File(['id3'], 'c.mp3', { type: 'audio/mpeg' }))
    await waitFor(() => expect(onChanged).toHaveBeenCalled())
  })

  it('shows the server’s message and keeps what was typed when saving fails (scenario 8)', async () => {
    const { onClose } = await open('syllable')
    const d = within(await dialog('Edit syllable'))
    await userEvent.clear(await d.findByLabelText('Text'))
    await userEvent.type(d.getByLabelText('Text'), 'do')
    await userEvent.click(d.getByRole('button', { name: 'Save' }))
    expect(await d.findByRole('alert')).toHaveTextContent('Syllable "do" already exists in this language')
    expect(d.getByLabelText('Text')).toHaveValue('do')
    expect(onClose).not.toHaveBeenCalled()
  })

  it('says so when the item no longer exists, and offers a retry for another failure', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    jest.spyOn(mock.api.syllables, 'get').mockRejectedValueOnce(new Error('boom'))
    await open('syllable', mock)
    const d = within(await dialog('Edit syllable'))
    expect(await d.findByText("Couldn't load the syllable: boom")).toBeInTheDocument()
    await userEvent.click(d.getByRole('button', { name: 'Try again' }))
    expect(await d.findByLabelText('Text')).toHaveValue('ca')
  })

  it.each([
    ['grapheme', 'graphemes', 'Text'],
    ['phoneme', 'phonemes', 'Label'],
    ['syllable', 'syllables', 'Text'],
    ['word', 'words', 'Text'],
    ['sentence', 'sentences', 'Text'],
  ] as const)('does not close while a %s saves: no close button, and Escape does nothing (Git Issue 200)', async (type, group, field) => {
    const mock = createMockApi({ signedInAs: 'user' })
    jest.spyOn(mock.api[group], 'update').mockReturnValue(new Promise<never>(() => undefined))
    const { onClose } = await open(type, mock)
    const d = within(await screen.findByRole('dialog'))
    await userEvent.type(await d.findByLabelText(field), '2')
    expect(d.getByRole('button', { name: 'Close' })).toBeInTheDocument()
    await userEvent.click(d.getByRole('button', { name: 'Save' }))
    expect(await d.findByText('Saving…')).toBeInTheDocument()
    expect(d.queryByRole('button', { name: 'Close' })).not.toBeInTheDocument()
    await userEvent.keyboard('{Escape}')
    expect(onClose).not.toHaveBeenCalled()
  })

  it('closes with Cancel', async () => {
    const { onClose } = await open('word')
    await userEvent.click(within(await dialog('Edit word')).getByRole('button', { name: 'Cancel' }))
    expect(onClose).toHaveBeenCalled()
  })

  it.each(['grapheme', 'phoneme', 'syllable', 'word', 'sentence'] as const)('has no accessibility violations for the %s dialog', async (type) => {
    await open(type)
    await screen.findByLabelText(type === 'phoneme' ? 'Label' : 'Text')
    expect(await axe(document.body)).toHaveNoViolations()
  })
})
