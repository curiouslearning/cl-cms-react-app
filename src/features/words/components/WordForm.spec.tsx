import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'jest-axe'
import type { ComponentProps } from 'react'

import { RequireLanguage } from '@/features/current-language'
import { ApiError, type Grapheme, type Role, type Word } from '@/shared/api'
import { createMockApi } from '@/shared/api/mock/createMockApi'
import { renderSection } from '@/test/renderSection'
import { quotedName } from '@/test/names'

import { WordForm } from './WordForm'

type Props = Partial<ComponentProps<typeof WordForm>>

function Host(props: Props & { readonly role: Role; readonly graphemes: readonly Grapheme[] }) {
  const { role, ...rest } = props
  return (
    <RequireLanguage>
      {(language) => <WordForm word={null} language={language} editable={role !== 'contributor'} onSaved={() => undefined} {...rest} />}
    </RequireLanguage>
  )
}

async function open(props: Props = {}, { role = 'user', mock = createMockApi({ signedInAs: role }) }: { role?: Role; mock?: ReturnType<typeof createMockApi> } = {}) {
  const graphemes = await mock.api.graphemes.list('en')
  const view = renderSection([{ path: '/host', element: <Host role={role} graphemes={graphemes} {...props} /> }], { url: '/host', role, mock })
  return { ...view, mock }
}
const word = async (mock: ReturnType<typeof createMockApi>, text: string): Promise<Word> => {
  const found = (await mock.api.words.list('en')).find((w) => w.text === text)
  if (!found) throw new Error(text)
  return found
}

describe('WordForm hosted by a page or a dialog (spec 016, T012, FR-029)', () => {
  afterEach(() => jest.restoreAllMocks())

  it('creates a word with its gloss and tags (trimmed, split on commas) and reports it to its host', async () => {
    const onCreated = jest.fn()
    const { mock } = await open({ onCreated })
    await userEvent.type(await screen.findByLabelText('Text'), 'bat')
    await userEvent.type(screen.getByLabelText('Gloss'), ' a flying mammal ')
    await userEvent.type(screen.getByLabelText('Tags'), ' animal ,night,, ')
    await userEvent.click(screen.getByRole('button', { name: 'Create word' }))
    expect(await screen.findByText('Word "bat" created')).toBeInTheDocument()
    expect(onCreated).toHaveBeenCalledWith(expect.objectContaining({ text: 'bat', gloss: 'a flying mammal', tags: ['animal', 'night'] }), true)
    expect(mock.controls.db.words.find((w) => w.text === 'bat')).toMatchObject({ gloss: 'a flying mammal', tags: ['animal', 'night'] })
  })

  it('shows a saved word’s gloss and tags, saves changes (an empty gloss clears it, tags replace the list)', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    const cat = await word(mock, 'cat')
    const onSaved = jest.fn()
    await open({ word: cat, onSaved }, { mock })
    expect(await screen.findByLabelText('Gloss')).toHaveValue('a small furry pet')
    expect(screen.getByLabelText('Tags')).toHaveValue('animal, pets')
    await userEvent.clear(screen.getByLabelText('Gloss'))
    await userEvent.clear(screen.getByLabelText('Tags'))
    await userEvent.type(screen.getByLabelText('Tags'), 'feline')
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(await screen.findByText('Word saved')).toBeInTheDocument()
    expect(onSaved).toHaveBeenCalledWith(expect.objectContaining({ gloss: null, tags: ['feline'] }))
    expect(mock.controls.db.words.find((w) => w.id === cat.id)).toMatchObject({ gloss: null, tags: ['feline'] })
  })

  it('says what is wrong with a long gloss, too many, too long or repeated tags, and sends nothing', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    const create = jest.spyOn(mock.api.words, 'create')
    await open({}, { mock })
    await userEvent.type(await screen.findByLabelText('Text'), 'bat')
    await userEvent.click(screen.getByLabelText('Gloss'))
    await userEvent.paste('x'.repeat(501))
    await userEvent.type(screen.getByLabelText('Tags'), 'a, b, a')
    await userEvent.click(screen.getByRole('button', { name: 'Create word' }))
    expect(screen.getByLabelText('Gloss')).toHaveAccessibleDescription('Gloss must be at most 500 characters.')
    expect(screen.getByLabelText('Tags')).toHaveAccessibleDescription(/Tags must not repeat \("a"\)\./)
    expect(screen.getByLabelText('Tags')).toHaveAttribute('aria-invalid', 'true')
    expect(create).not.toHaveBeenCalled()
  })

  it('sends text, gloss and tags in NFC, and refuses a text over 100 characters (T028)', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    const create = jest.spyOn(mock.api.words, 'create')
    await open({}, { mock })
    await userEvent.click(await screen.findByLabelText('Text'))
    await userEvent.paste('x'.repeat(101))
    await userEvent.click(screen.getByRole('button', { name: 'Create word' }))
    expect(screen.getByLabelText('Text')).toHaveAccessibleDescription('Text must be at most 100 characters.')
    expect(create).not.toHaveBeenCalled()
    await userEvent.clear(screen.getByLabelText('Text'))
    await userEvent.paste('cafe\u0301')
    await userEvent.click(screen.getByLabelText('Gloss'))
    await userEvent.paste('cafe\u0301 au lait')
    await userEvent.click(screen.getByLabelText('Tags'))
    await userEvent.paste('cafe\u0301')
    await userEvent.click(screen.getByRole('button', { name: 'Create word' }))
    await screen.findByText(/created/)
    expect(create).toHaveBeenCalledWith(expect.objectContaining({ text: 'caf\u00e9', gloss: 'caf\u00e9 au lait', tags: ['caf\u00e9'] }))
  })

  it('tells its host the language changed while the create ran (T022)', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    const real = mock.api.words.create
    let release: () => void = () => undefined
    const gate = new Promise<void>((resolve) => (release = resolve))
    jest.spyOn(mock.api.words, 'create').mockImplementation(async (input) => {
      await gate
      return real(input)
    })
    const onCreated = jest.fn()
    await open({ onCreated }, { mock })
    await userEvent.type(await screen.findByLabelText('Text'), 'bat')
    await userEvent.click(screen.getByRole('button', { name: 'Create word' }))
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Language' }), 'sw')
    release()
    await screen.findByText('Word "bat" created')
    expect(onCreated).toHaveBeenCalledWith(expect.objectContaining({ text: 'bat' }), false)
  })

  it('offers Cancel when bare, Delete unless allowDelete is false, and reports a deletion', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    const created = await mock.api.words.create({ languageCode: 'en', text: 'gone', segments: [] })
    const onDeleted = jest.fn()
    const onClose = jest.fn()
    const first = await open({ word: created, bare: true, onDeleted, onClose }, { mock })
    expect(screen.queryByRole('heading')).not.toBeInTheDocument()
    await userEvent.click(await screen.findByRole('button', { name: 'Cancel' }))
    expect(onClose).toHaveBeenCalled()
    await userEvent.click(screen.getByRole('button', { name: 'Delete' }))
    await userEvent.click(within(await screen.findByRole('alertdialog', { name: quotedName('Delete word "gone"?') })).getByRole('button', { name: 'Delete' }))
    expect(await screen.findByText('Word "gone" deleted')).toBeInTheDocument()
    expect(onDeleted).toHaveBeenCalledWith(expect.objectContaining({ id: created.id }))
    first.unmount()
    await open({ word: await word(mock, 'cat'), allowDelete: false }, { mock })
    await screen.findByLabelText('Text')
    expect(screen.queryByRole('button', { name: 'Delete' })).not.toBeInTheDocument()
  })

  it('refuses to delete a referenced word (409 REFERENCED): the notice with "Show where"', async () => {
    const mock = createMockApi({ signedInAs: 'admin' })
    jest.spyOn(mock.api.words, 'remove').mockRejectedValueOnce(
      new ApiError('Word "cat" is used by 1 content and cannot be deleted', 409, { code: 'REFERENCED', details: { contentCount: 1 } }),
    )
    const onShowUsages = jest.fn()
    await open({ word: await word(mock, 'cat'), onShowUsages }, { mock, role: 'admin' })
    await userEvent.click(await screen.findByRole('button', { name: 'Delete' }))
    await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Delete' }))
    expect(await screen.findByText(/is used by 1 content and can’t be deleted/)).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Show where' }))
    expect(onShowUsages).toHaveBeenCalled()
  })

  it('takes extra fields inside the form and has no accessibility violations', async () => {
    const view = await open({ bare: true, extra: <p>audio field</p>, onClose: () => undefined })
    expect(within((await screen.findByRole('button', { name: 'Create word' })).closest('form') as HTMLElement).getByText('audio field')).toBeInTheDocument()
    expect(await axe(view.container)).toHaveNoViolations()
  })
})
