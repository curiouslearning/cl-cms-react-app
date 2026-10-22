import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'jest-axe'

import { ApiError, type Role } from '@/shared/api'
import { createMockApi } from '@/shared/api/mock/createMockApi'
import { seedIds } from '@/shared/api/mock/seed'
import { renderSection } from '@/test/renderSection'

import { WordDetailPage } from './WordDetailPage'

const routes = [
  { path: '/words', element: <p>words list</p> },
  { path: '/words/new', element: <WordDetailPage /> },
  { path: '/words/:id', element: <WordDetailPage /> },
]
const open = (url: string, role: Role = 'user', mock = createMockApi({ signedInAs: role })) => renderSection(routes, { url, role, mock })
const form = (name: string) => screen.findByRole('region', { name })
const chips = (region: ReturnType<typeof within>) =>
  region.getAllByRole('listitem').map((li: HTMLElement) => li.getAttribute('aria-label'))

afterEach(() => jest.restoreAllMocks())

describe('WordDetailPage: new word (spec 007, US4)', () => {
  it('says the text is required and sends nothing', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    const create = jest.spyOn(mock.api.words, 'create')
    open('/words/new', 'user', mock)
    const region = within(await form('New word'))
    await userEvent.click(region.getByRole('button', { name: 'Create word' }))
    expect(region.getByLabelText('Text')).toHaveAccessibleDescription('Text is required.')
    expect(create).not.toHaveBeenCalled()
  })

  it('creates a word with auto-filled segments in the chosen language and opens it', async () => {
    const { controls, router } = open('/words/new')
    const region = within(await form('New word'))
    expect(region.getByText('Language: English (en)')).toBeInTheDocument()
    await userEvent.type(region.getByLabelText('Text'), 'bat')
    await userEvent.click(region.getByRole('button', { name: 'Auto-fill from text' }))
    expect(chips(region)).toEqual(['segment 1, b (/b/)', 'segment 2, a (/a/)', 'segment 3, t (/t/)'])
    await userEvent.click(region.getByRole('button', { name: 'Create word' }))
    expect(await screen.findByRole('region', { name: 'Word "bat"' })).toBeInTheDocument()
    const saved = controls.db.words.find((w) => w.text === 'bat')
    expect(saved?.segments).toEqual(['b', 'a', 't'].map(seedIds.sound))
    expect(saved?.languageCode).toBe('en')
    expect(router.state.location.pathname).toBe(`/words/${saved?.id ?? ''}`)
    expect(screen.getByText('Word "bat" created')).toBeInTheDocument()
  })

  it('shows the server’s conflict message for a duplicate text', async () => {
    open('/words/new')
    const region = within(await form('New word'))
    await userEvent.type(region.getByLabelText('Text'), 'cat')
    await userEvent.click(region.getByRole('button', { name: 'Create word' }))
    expect(await region.findByRole('alert')).toHaveTextContent('Word "cat" already exists in this language')
  })

  it('is read-only until a retry loads the graphemes when they fail (T031)', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    const create = jest.spyOn(mock.api.words, 'create')
    jest.spyOn(mock.api.graphemes, 'list').mockRejectedValueOnce(new Error('Gateway timeout'))
    open('/words/new', 'user', mock)
    const region = within(await form('New word'))
    expect(region.getByRole('alert')).toHaveTextContent("Couldn't load the language's graphemes, so the segments can't be changed: Gateway timeout")
    expect(region.getByLabelText('Text')).toBeDisabled()
    expect(region.queryByRole('button', { name: 'Create word' })).not.toBeInTheDocument()
    expect(region.queryByRole('button', { name: /Add segment|Auto-fill/ })).not.toBeInTheDocument()
    await userEvent.click(region.getByRole('button', { name: 'Try again to load the graphemes' }))
    expect(await region.findByRole('button', { name: 'Create word' })).toBeInTheDocument()
    expect(region.getByLabelText('Text')).toBeEnabled()
    await userEvent.type(region.getByLabelText('Text'), 'bat')
    await userEvent.click(region.getByRole('button', { name: 'Auto-fill from text' }))
    await userEvent.click(region.getByRole('button', { name: 'Create word' }))
    expect(await screen.findByRole('region', { name: 'Word "bat"' })).toBeInTheDocument()
    expect(create).toHaveBeenCalledTimes(1)
  })

  it('returns to the list when the language changes', async () => {
    const { router } = open('/words/new')
    await form('New word')
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Language' }), 'sw')
    expect(await screen.findByText('words list')).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/words')
  })

  it('stays on the new language\'s list when the language changes while the create is in flight (T022)', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    const real = mock.api.words.create
    let release: () => void = () => undefined
    const gate = new Promise<void>((resolve) => (release = resolve))
    jest.spyOn(mock.api.words, 'create').mockImplementation(async (input) => {
      await gate
      return real(input)
    })
    const { router } = open('/words/new', 'user', mock)
    const region = within(await form('New word'))
    await userEvent.type(region.getByLabelText('Text'), 'bat')
    await userEvent.click(region.getByRole('button', { name: 'Create word' }))
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Language' }), 'sw')
    expect(await screen.findByText('words list')).toBeInTheDocument()
    release()
    expect(await screen.findByText('Word "bat" created')).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/words')
  })

  it('has no axe violations', async () => {
    const { container } = open('/words/new')
    await form('New word')
    expect(await axe(container)).toHaveNoViolations()
  })
})

describe('WordDetailPage: a saved word (spec 007, US4)', () => {
  const CAT = `/words/${seedIds.word('cat')}`

  it('shows the word’s segments in order', async () => {
    open(CAT)
    const region = within(await form('Word "cat"'))
    expect(region.getByLabelText('Text')).toHaveValue('cat')
    expect(chips(region)).toEqual(['segment 1, c (/k/)', 'segment 2, a (/a/)', 'segment 3, t (/t/)'])
  })

  it('saves a changed text and reordered segments, even when they no longer spell it', async () => {
    const { controls } = open(CAT)
    const region = within(await form('Word "cat"'))
    await userEvent.clear(region.getByLabelText('Text'))
    await userEvent.type(region.getByLabelText('Text'), 'act')
    await userEvent.click(region.getByRole('button', { name: 'Move segment 2, a (/a/) earlier' }))
    expect(region.queryByRole('note')).not.toBeInTheDocument()
    await userEvent.click(region.getByRole('button', { name: 'Remove segment 3, t (/t/)' }))
    expect(region.getByRole('note')).toHaveTextContent('The segments spell "ac", not "act". You can still save.')
    await userEvent.click(region.getByRole('button', { name: 'Save' }))
    expect(await screen.findByText('Word saved')).toBeInTheDocument()
    const saved = controls.db.words.find((w) => w.id === seedIds.word('cat'))
    expect(saved).toMatchObject({ text: 'act', segments: [seedIds.sound('a'), seedIds.sound('c')] })
  })

  it('deletes after confirmation and opens the list; cancelling keeps it', async () => {
    const { controls, router } = open(CAT)
    const region = within(await form('Word "cat"'))
    await userEvent.click(region.getByRole('button', { name: 'Delete' }))
    await userEvent.click(within(await screen.findByRole('alertdialog', { name: 'Delete word "cat"?' })).getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())
    expect(controls.db.words.some((w) => w.id === seedIds.word('cat'))).toBe(true)
    await userEvent.click(region.getByRole('button', { name: 'Delete' }))
    await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Delete' }))
    expect(await screen.findByText('words list')).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/words')
    expect(controls.db.words.some((w) => w.id === seedIds.word('cat'))).toBe(false)
  })

  it('shows the server\'s conflict message when renaming onto an existing word, and keeps the word (T027)', async () => {
    const { controls } = open(CAT)
    const region = within(await form('Word "cat"'))
    await userEvent.clear(region.getByLabelText('Text'))
    await userEvent.type(region.getByLabelText('Text'), 'dog')
    await userEvent.click(region.getByRole('button', { name: 'Save' }))
    expect(await region.findByRole('alert')).toHaveTextContent('Word "dog" already exists in this language')
    expect(controls.db.words.find((w) => w.id === seedIds.word('cat'))?.text).toBe('cat')
    expect(region.getByLabelText('Text')).toHaveValue('dog')
  })

  it('keeps Save and Delete busy while a deletion is pending (T023)', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    const real = mock.api.words.remove
    let release: () => void = () => undefined
    const gate = new Promise<void>((resolve) => (release = resolve))
    jest.spyOn(mock.api.words, 'remove').mockImplementation(async (id) => {
      await gate
      return real(id)
    })
    const update = jest.spyOn(mock.api.words, 'update')
    open(CAT, 'user', mock)
    const region = within(await form('Word "cat"'))
    await userEvent.click(region.getByRole('button', { name: 'Delete' }))
    await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Delete' }))
    expect(await region.findByText('Deleting…')).toBeInTheDocument()
    expect(region.getByRole('button', { name: 'Delete' })).toHaveAttribute('aria-disabled', 'true')
    expect(region.getByRole('button', { name: 'Save' })).toHaveAttribute('aria-disabled', 'true')
    await userEvent.click(region.getByRole('button', { name: 'Save' }))
    expect(update).not.toHaveBeenCalled()
    release()
    expect(await screen.findByText('words list')).toBeInTheDocument()
  })

  it('shows a failed deletion’s message and stays', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    open(CAT, 'user', mock)
    const region = within(await form('Word "cat"'))
    mock.controls.failNext('Database is read-only')
    await userEvent.click(region.getByRole('button', { name: 'Delete' }))
    await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Delete' }))
    expect(await region.findByRole('alert')).toHaveTextContent('Database is read-only')
  })

  it('is read-only for contributors', async () => {
    open(CAT, 'contributor')
    const region = within(await form('Word "cat"'))
    expect(region.getByText('Contributors have read-only access to words.')).toBeInTheDocument()
    expect(region.getByLabelText('Text')).toBeDisabled()
    expect(chips(region)).toHaveLength(3)
    expect(region.queryByRole('button', { name: /Save|Delete|Move|Remove|Add|Auto-fill/ })).not.toBeInTheDocument()
  })

  it('offers to try again when the word fails to load (T026)', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    jest.spyOn(mock.api.words, 'get').mockRejectedValueOnce(new Error('Gateway timeout'))
    open(CAT, 'user', mock)
    expect(await screen.findByText("Couldn't load the word: Gateway timeout")).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await form('Word "cat"')).toBeInTheDocument()
  })

  it('freezes only the segments when the language\'s graphemes fail to load, and unfreezes them after a retry (T030)', async () => {
    const play = jest.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined)
    const mock = createMockApi({ signedInAs: 'user' })
    await mock.api.words.uploadAudio(seedIds.word('cat'), new File(['a'], 'cat.mp3', { type: 'audio/mpeg' }))
    jest.spyOn(mock.api.graphemes, 'list').mockRejectedValueOnce(new Error('Gateway timeout'))
    open(CAT, 'user', mock)
    const region = within(await form('Word "cat"'))
    expect(chips(region)).toEqual(['segment 1, c (/k/)', 'segment 2, a (/a/)', 'segment 3, t (/t/)'])
    expect(region.getByRole('alert')).toHaveTextContent("Couldn't load the language's graphemes, so the segments can't be changed: Gateway timeout")
    // The segment builder is disabled...
    expect(region.queryByRole('button', { name: /Move|Remove segment|Add segment|Auto-fill/ })).not.toBeInTheDocument()
    expect(region.queryByLabelText('Sound to add')).not.toBeInTheDocument()
    // ...but the text, Delete and the audio are not.
    expect(region.getByLabelText('Text')).toBeEnabled()
    expect(region.getByRole('button', { name: 'Delete' })).toBeInTheDocument()
    const audio = within(screen.getByRole('region', { name: 'Audio' }))
    await userEvent.click(audio.getByRole('button', { name: 'Play audio of "cat"' }))
    expect(play).toHaveBeenCalled()
    expect(audio.getByRole('button', { name: 'Remove audio of "cat"' })).toBeInTheDocument()
    expect(region.queryByText('Contributors have read-only access to words.')).not.toBeInTheDocument()
    // Saving a rename keeps the segments the word was loaded with.
    await userEvent.clear(region.getByLabelText('Text'))
    await userEvent.type(region.getByLabelText('Text'), 'cats')
    await userEvent.click(region.getByRole('button', { name: 'Save' }))
    expect(await screen.findByText('Word saved')).toBeInTheDocument()
    expect(mock.controls.db.words.find((w) => w.id === seedIds.word('cat'))).toMatchObject({
      text: 'cats',
      segments: ['c', 'a', 't'].map(seedIds.sound),
    })
    await userEvent.click(region.getByRole('button', { name: 'Try again to load the graphemes' }))
    expect(await region.findByLabelText('Sound to add')).toBeInTheDocument()
    expect(region.getByRole('button', { name: 'Move segment 2, a (/a/) earlier' })).toBeInTheDocument()
    expect(region.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('says when the word does not exist', async () => {
    open('/words/nope')
    expect(await screen.findByRole('heading', { name: 'Word not found' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Back to words' })).toHaveAttribute('href', '/words')
  })

  it('returns to the list when the language changes', async () => {
    const { router } = open(CAT)
    await form('Word "cat"')
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Language' }), 'hi')
    expect(await screen.findByText('words list')).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/words')
  })

  it('has no axe violations', async () => {
    const { container } = open(CAT)
    await form('Word "cat"')
    expect(await axe(container)).toHaveNoViolations()
  })
})

describe('WordDetailPage: where it is used (spec 013, US7)', () => {
  it('says "Not used" for an item no content references (scenarios 1, 2)', async () => {
    open(`/words/${seedIds.word('cat')}`)
    expect(await within(await screen.findByRole('region', { name: 'Used in' })).findByText('Not used by any content.')).toBeInTheDocument()
  })

  it('explains a delete refused because contents reference the word (409 REFERENCED, scenario 3)', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    jest.spyOn(mock.api.words, 'remove').mockRejectedValue(new ApiError('Word cat is used by 2 contents; see its usages', 409, { code: 'REFERENCED', details: { contentCount: 2 } }))
    open(`/words/${seedIds.word('cat')}`, 'user', mock)
    const word = within(await form('Word "cat"'))
    await userEvent.click(word.getByRole('button', { name: 'Delete' }))
    await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Delete' }))
    expect(await word.findByText('Word "cat" is used by 2 contents and can’t be deleted while they reference it.')).toBeInTheDocument()
    await userEvent.click(word.getByRole('button', { name: 'Show where' }))
    expect(screen.getByRole('heading', { name: 'Used in' })).toHaveFocus()
  })

})
