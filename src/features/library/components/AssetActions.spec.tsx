import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'jest-axe'

import { ApiError, type AssetType } from '@/shared/api'
import { createMockApi } from '@/shared/api/mock/createMockApi'
import { seedIds } from '@/shared/api/mock/seed'
import { quotedName } from '@/test/names'

import { AssetActions } from './AssetActions'
import { renderForm } from './renderForm'

async function idOf(mock: ReturnType<typeof createMockApi>, type: AssetType): Promise<string> {
  switch (type) {
    case 'grapheme':
      return (await mock.api.graphemes.create({ languageCode: 'en', text: 'qq' })).id
    case 'word':
      return seedIds.word('cat')
    case 'phoneme':
      return (await mock.api.phonemes.create({ languageCode: 'en', label: '/qq/' })).id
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

async function open(type: AssetType = 'word', { role = 'user' as 'user' | 'contributor', id, mock = createMockApi({ signedInAs: role }) }: { role?: 'user' | 'contributor'; id?: string; mock?: ReturnType<typeof createMockApi> } = {}) {
  const asset = await mock.api.library.asset(id ?? (await idOf(mock, type)))
  const onChanged = jest.fn()
  const onDeleted = jest.fn()
  const onShowUsages = jest.fn()
  const view = renderForm(() => <AssetActions asset={asset} onChanged={onChanged} onDeleted={onDeleted} onShowUsages={onShowUsages} />, { mock, role })
  return { ...view, mock, asset, onChanged, onDeleted, onShowUsages }
}
const confirmDelete = async (title: string) => {
  await userEvent.click(await screen.findByRole('button', { name: 'Delete' }))
  await userEvent.click(within(await screen.findByRole('alertdialog', { name: quotedName(title) })).getByRole('button', { name: 'Delete' }))
}

describe('AssetActions (spec 016, US4 scenarios 4, 6, 7)', () => {
  afterEach(() => jest.restoreAllMocks())

  it('has an Edit button that opens the type’s dialog, and reports a saved change', async () => {
    const { onChanged } = await open()
    await userEvent.click(await screen.findByRole('button', { name: 'Edit' }))
    const dialog = within(await screen.findByRole('dialog', { name: 'Edit word' }))
    await userEvent.type(await dialog.findByLabelText('Gloss'), '!')
    await userEvent.click(dialog.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(onChanged).toHaveBeenCalledTimes(1)
  })

  it('returns focus to Edit when the dialog closes', async () => {
    await open()
    const edit = await screen.findByRole('button', { name: 'Edit' })
    await userEvent.click(edit)
    await userEvent.click(within(await screen.findByRole('dialog', { name: 'Edit word' })).getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(edit).toHaveFocus())
  })

  it.each([
    ['grapheme', 'Delete letter "qq"?', 'Letter "qq" deleted'],
    ['phoneme', 'Delete phoneme "/qq/"?', 'Phoneme "/qq/" deleted'],
    ['syllable', 'Delete syllable "ca"?', 'Syllable "ca" deleted'],
    ['word', 'Delete word "cat"?', 'Word "cat" deleted'],
    ['sentence', 'Delete sentence "The cat sat."?', 'Sentence "The cat sat." deleted'],
  ] as const)('deletes a %s after a confirmation and reports it (scenario 6)', async (type, title, toast) => {
    const { mock, asset, onDeleted } = await open(type)
    await confirmDelete(title)
    expect(await screen.findByText(toast)).toBeInTheDocument()
    expect(onDeleted).toHaveBeenCalledTimes(1)
    await expect(mock.api.library.asset(asset.id)).rejects.toMatchObject({ status: 404 })
  })

  it('does nothing when the confirmation is cancelled', async () => {
    const { mock, asset, onDeleted } = await open('word')
    await userEvent.click(await screen.findByRole('button', { name: 'Delete' }))
    const question = within(await screen.findByRole('alertdialog'))
    // Git Issue 39: a delete removes no recording.
    expect(question.getByText('Its recordings are kept. This cannot be undone.')).toBeInTheDocument()
    await userEvent.click(question.getByRole('button', { name: 'Cancel' }))
    expect(onDeleted).not.toHaveBeenCalled()
    await expect(mock.api.library.asset(asset.id)).resolves.toBeDefined()
  })

  it('refuses a letter that contents use (409 REFERENCED): the count, "Show where" moves to Used by, nothing is deleted (scenario 7)', async () => {
    const { onDeleted, onShowUsages } = await open('grapheme', { id: seedIds.grapheme('c') })
    await confirmDelete('Delete letter "c"?')
    expect(await screen.findByRole('alert')).toHaveTextContent(/Letter "c" is used by 2 contents and can’t be deleted while they reference it\./)
    await userEvent.click(screen.getByRole('button', { name: 'Show where' }))
    expect(onShowUsages).toHaveBeenCalled()
    expect(onDeleted).not.toHaveBeenCalled()
    expect(screen.getByRole('button', { name: 'Delete' })).not.toHaveAttribute('aria-disabled')
  })

  it('shows the REFERENCED notice for a syllable too (the API may refuse it), singular for one content', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    const id = (await mock.api.syllables.list('en'))[0]?.id ?? ''
    jest.spyOn(mock.api.syllables, 'remove').mockRejectedValueOnce(new ApiError('In use', 409, { code: 'REFERENCED', details: { contentCount: 1 } }))
    const { onDeleted } = await open('syllable', { mock, id })
    await confirmDelete('Delete syllable "ca"?')
    expect(await screen.findByRole('alert')).toHaveTextContent('Syllable "ca" is used by 1 content and can’t be deleted while they reference it.')
    expect(onDeleted).not.toHaveBeenCalled()
  })

  it('shows a phoneme’s plain 409 like any failure, without the notice', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    const k = (await mock.api.phonemes.list('en')).find((p) => p.label === '/k/')
    const { onDeleted } = await open('phoneme', { mock, id: k?.id ?? '' })
    await confirmDelete('Delete phoneme "/k/"?')
    expect(await screen.findByRole('alert')).toHaveTextContent('Phoneme "/k/" is used by 2 sounds and cannot be deleted')
    expect(screen.queryByRole('button', { name: 'Show where' })).not.toBeInTheDocument()
    expect(onDeleted).not.toHaveBeenCalled()
  })

  it('shows another failure and keeps one action at a time', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    const real = mock.api.words.remove
    let release: () => void = () => undefined
    const gate = new Promise<void>((resolve) => (release = resolve))
    const remove = jest.spyOn(mock.api.words, 'remove').mockImplementation(async (id) => {
      await gate
      return real(id)
    })
    await open('word', { mock })
    await confirmDelete('Delete word "cat"?')
    expect(await screen.findByText('Deleting…')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Delete' })).toHaveAttribute('aria-disabled', 'true')
    await userEvent.click(screen.getByRole('button', { name: 'Delete' }))
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    release()
    await screen.findByText('Word "cat" deleted')
    expect(remove).toHaveBeenCalledTimes(1)
  })

  it('shows a server failure and offers Delete again', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    jest.spyOn(mock.api.words, 'remove').mockRejectedValueOnce(new Error('boom'))
    await open('word', { mock })
    await confirmDelete('Delete word "cat"?')
    expect(await screen.findByRole('alert')).toHaveTextContent('boom')
    expect(screen.getByRole('button', { name: 'Delete' })).not.toHaveAttribute('aria-disabled')
  })

  it('has no accessibility violations', async () => {
    const { container } = await open('word')
    await screen.findByRole('button', { name: 'Delete' })
    expect(await axe(container)).toHaveNoViolations()
  })
})
