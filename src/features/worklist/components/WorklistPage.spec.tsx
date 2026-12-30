import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'jest-axe'

import { ApiError, type RecordingWorklist, type Role, type WorklistItem, type WorklistToCreate } from '@/shared/api'
import { createMockApi } from '@/shared/api/mock/createMockApi'
import { seedIds } from '@/shared/api/mock/seed'
import { renderSection } from '@/test/renderSection'

import { WorklistPage } from './WorklistPage'

const PATH = '/library/worklist'
const FOX = { appId: 'word-garden:the-fox::en', title: 'The Fox' }
const routes = [{ path: PATH, element: <WorklistPage /> }]
const render = (url = PATH, role: Role = 'user', mock = createMockApi({ signedInAs: role })) =>
  renderSection(routes, { url, role, mock, language: 'en', picker: false })

const item = (text: string, over: Partial<WorklistItem> = {}): WorklistItem => ({
  id: `id-${text}`,
  key: `en.word.${text}`,
  type: 'word',
  text,
  gloss: null,
  pronunciation: null,
  neededBy: [],
  pendingDraft: false,
  sounds: null,
  ...over,
})
const answer = (items: readonly WorklistItem[], over: Partial<RecordingWorklist> = {}): RecordingWorklist => ({
  languageCode: 'en',
  counts: { grapheme: 0, syllable: 0, word: items.length, sentence: 0 },
  games: [{ ...FOX, status: 'blocking', message: null, short: 0, toRecord: 0, notInLibrary: 0 }],
  toCreate: [],
  items,
  total: items.length,
  limit: 50,
  offset: 0,
  ...over,
})
/** The page on a given answer. */
function renderAnswer(result: RecordingWorklist, url = PATH, role: Role = 'user') {
  const mock = createMockApi({ signedInAs: role })
  const read = jest.spyOn(mock.api.library, 'worklist').mockResolvedValue(result)
  return { read, ...render(url, role, mock) }
}

const list = () => screen.findByRole('region', { name: 'Items to record in English' })
const rowOf = async (name: RegExp) => within(await list()).getByRole('row', { name })
const search = (router: { state: { location: { search: string } } }) => router.state.location.search

describe('WorklistPage: the list (Git Issue 41, US1)', () => {
  afterEach(() => jest.restoreAllMocks())

  it("lists the language's unrecorded items, each linked to its panel in the library", async () => {
    const { api } = render()
    expect(await screen.findByRole('heading', { level: 1, name: 'Recording worklist' })).toBeInTheDocument()
    const rows = within(await list()).getAllByRole('row').slice(1)
    const { total } = await api.library.worklist('en')
    expect(rows).toHaveLength(Math.min(total, 50))
    const cat = await rowOf(/^cat /)
    expect(within(cat).getByText('Word')).toBeInTheDocument()
    expect(within(cat).getByRole('link', { name: 'cat' })).toHaveAttribute('href', `/library?tab=words&asset=${seedIds.word('cat')}`)
    expect(screen.getByRole('link', { name: 'Back to the library' })).toHaveAttribute('href', '/library')
  })

  it('says what is missing, who needs it and that a draft waits, keeping the order of the answer', async () => {
    const phoneme = (label: string) => ({ id: `p-${label}`, label, ipa: null })
    const { container } = renderAnswer(
      answer([
        item('zebra', { neededBy: [FOX, { appId: 'x::en', title: 'Sight Words' }], pendingDraft: true, gloss: 'an animal' }),
        item('c', { type: 'grapheme', pendingDraft: null, sounds: [{ id: 's1', phoneme: phoneme('/k/'), pendingDraft: false }, { id: 's2', phoneme: phoneme('/s/'), pendingDraft: true }] }),
        item('q', { type: 'grapheme', pendingDraft: null, sounds: [] }),
      ]),
    )
    const rows = within(await list()).getAllByRole('row').slice(1)
    expect(rows.map((row) => within(row).getByRole('link').textContent)).toEqual(['zebra', 'c', 'q'])
    const [zebra, c, q] = rows.map((row) => within(row))
    expect(zebra?.getByText('The Fox, Sight Words')).toBeInTheDocument()
    expect(zebra?.getByText('Draft waiting')).toBeInTheDocument()
    expect(zebra?.getByText('an animal')).toBeInTheDocument()
    expect(c?.getByText('/k/')).toBeInTheDocument()
    expect(c?.getByText('/s/')).toBeInTheDocument()
    // Only the sound whose recording waits says so.
    expect(c?.getAllByText('Draft waiting')).toHaveLength(1)
    expect(c?.getByText('/s/').parentElement?.parentElement).toHaveTextContent('/s/Draft waiting')
    expect(c?.getByText('No game')).toBeInTheDocument()
    expect(q?.getByText('No sound yet: add one in the library')).toBeInTheDocument()
    expect(await axe(container)).toHaveNoViolations()
  })

  it("shows a sound's label as text in the language's script, with its IPA in brackets", async () => {
    renderAnswer(answer([item('त', { type: 'grapheme', pendingDraft: null, sounds: [{ id: 's1', phoneme: { id: 'p1', label: 'त', ipa: 't̪' }, pendingDraft: false }] })]))
    const row = within(await list()).getAllByRole('row')[1]
    if (!row) throw new Error('No row')
    const [, label] = within(row).getAllByText('त')
    expect(label).toHaveAttribute('lang', 'en')
    expect(within(row).getByText('t̪')).toHaveAttribute('lang', 'und-fonipa')
    expect(label?.parentElement).toHaveTextContent('त [t̪]')
  })

  it('filters by kind and by game, in the address, from page 1', async () => {
    const { read, router } = renderAnswer(answer([item('cat')]), `${PATH}?page=1`)
    await list()
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Kind of item' }), 'Words (1)')
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Needed by' }), 'The Fox')
    await waitFor(() => expect(read).toHaveBeenLastCalledWith('en', { type: 'word', neededBy: FOX.appId, limit: 50, offset: 0 }))
    expect(search(router)).toBe(`?type=word&neededBy=${encodeURIComponent(FOX.appId)}`)
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Needed by' }), 'Needed by a game')
    await waitFor(() => expect(read).toHaveBeenLastCalledWith('en', { type: 'word', neededBy: 'any', limit: 50, offset: 0 }))
  })

  it('pages by 50, and goes back to the last page when the page is past the end', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    const read = jest
      .spyOn(mock.api.library, 'worklist')
      .mockImplementation((_language, query) => Promise.resolve(answer((query?.offset ?? 0) >= 60 ? [] : [item('cat')], { total: 60, offset: query?.offset ?? 0 })))
    const { router } = render(`${PATH}?page=3`, 'user', mock)
    const counts: string[] = []
    const watch = new MutationObserver(() => counts.push(screen.queryByText(/^Showing/)?.textContent ?? ''))
    watch.observe(document.body, { childList: true, subtree: true, characterData: true })
    expect(await screen.findByText('51 to 60 of 60')).toBeInTheDocument()
    expect(search(router)).toBe('?page=2')
    watch.disconnect()
    // The empty page past the end is not announced on the way.
    expect(counts.filter((text) => text.startsWith('Showing 0'))).toEqual([])
    expect(screen.getByRole('button', { name: 'Next' })).toHaveAttribute('aria-disabled', 'true')
    await userEvent.click(screen.getByRole('button', { name: 'Previous' }))
    expect(await screen.findByText('1 to 50 of 60')).toBeInTheDocument()
    expect(read).toHaveBeenLastCalledWith('en', { limit: 50, offset: 0 })
    expect(search(router)).toBe('')
  })

  it('announces how many show, and never the count of the view before', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    const read = jest.spyOn(mock.api.library, 'worklist').mockResolvedValue(answer([item('cat')], { total: 60 }))
    render(PATH, 'user', mock)
    const status = await screen.findByText('Showing 1 of 60 · Page 1 of 2')
    expect(status).toHaveAttribute('role', 'status')
    let arrive: (result: RecordingWorklist) => void = () => undefined
    read.mockReturnValue(new Promise((resolve) => (arrive = resolve)))
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Kind of item' }), 'word')
    expect(status).toBeEmptyDOMElement()
    expect(screen.queryByText(/of 60/)).not.toBeInTheDocument()
    act(() => arrive(answer([item('cat')])))
    // The same element says it, so a screen reader hears it, also when one page holds everything.
    await waitFor(() => expect(status).toHaveTextContent(/^Showing 1 of 1$/))
  })

  it('says when nothing is left, and offers to clear filters that match nothing', async () => {
    const { unmount } = renderAnswer(answer([]))
    expect(await screen.findByText('Nothing in English is waiting for a recording.')).toBeInTheDocument()
    unmount()
    const { router } = renderAnswer(answer([], { counts: { grapheme: 2, syllable: 0, word: 0, sentence: 0 } }), `${PATH}?type=word`)
    expect(await screen.findByText('No item matches these filters.')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Clear filters' }))
    expect(search(router)).toBe('')
  })

  it('offers another try after a failed load, and a way out of a game that is not switched on any more', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    const read = jest.spyOn(mock.api.library, 'worklist').mockRejectedValueOnce(new ApiError('Server down', 500))
    const { router, unmount } = render(PATH, 'user', mock)
    expect(await screen.findByText("Couldn't load the worklist: Server down")).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await list()).toBeInTheDocument()
    expect(read).toHaveBeenCalledTimes(2)
    expect(search(router)).toBe('')
    unmount()

    const gone = render(`${PATH}?neededBy=gone::en`)
    expect(await screen.findByText(/is not a game switched on/)).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Clear filters' }))
    expect(await list()).toBeInTheDocument()
    expect(search(gone.router)).toBe('')
  })

  it("clears the filters when another language is picked, without asking for the old language's game", async () => {
    const { read, router } = renderAnswer(answer([item('cat')]), `${PATH}?neededBy=${encodeURIComponent(FOX.appId)}`)
    await list()
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Language' }), 'sw')
    await waitFor(() => expect(read).toHaveBeenLastCalledWith('sw', { limit: 50, offset: 0 }))
    await waitFor(() => expect(search(router)).toBe(''))
    expect(read.mock.calls.filter(([language, query]) => language === 'sw' && query?.neededBy !== undefined)).toEqual([])
  })

  it('tells a contributor that the library is read-only, without an upload', async () => {
    render(PATH, 'contributor')
    expect(await list()).toBeInTheDocument()
    expect(screen.getByText('Contributors have read-only access to the library.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^Upload/ })).not.toBeInTheDocument()
  })
})

const TO_CREATE: WorklistToCreate = { type: 'word', upTo: 7, tag: 'ftm', maxTextLength: 8, neededBy: [FOX, { appId: 'x::en', title: 'Sight Words' }] }
const LINE = /^Up to 7 words tagged “ftm” of at most 8 characters/

describe('WorklistPage: what is still to be created (Git Issue 41, slice 3)', () => {
  afterEach(() => jest.restoreAllMocks())

  it('starts with what the library does not have, told apart from the items in words, and counts it apart', async () => {
    const { container } = renderAnswer(answer([item('cat')], { toCreate: [TO_CREATE] }))
    const rows = within(await list()).getAllByRole('row').slice(1)
    expect(rows).toHaveLength(2)
    const line = within(await rowOf(LINE))
    expect(rows[0]).toBe(await rowOf(LINE))
    expect(line.getByText('To be created')).toBeInTheDocument()
    expect(line.getByText('Word')).toBeInTheDocument()
    expect(line.getByText('The Fox, Sight Words')).toBeInTheDocument()
    // Not a library item: nothing to open, nothing to upload onto.
    expect(line.queryByRole('link')).not.toBeInTheDocument()
    expect(line.queryByRole('button', { name: /^Upload/ })).not.toBeInTheDocument()
    expect(screen.getByText('Showing 1 of 1 · Up to 7 to be created')).toHaveAttribute('role', 'status')
    expect(await axe(container)).toHaveNoViolations()
  })

  it('shows the lines on the first page only', async () => {
    renderAnswer(answer([item('cat')], { toCreate: [TO_CREATE], total: 60, offset: 50 }), `${PATH}?page=2`)
    expect(await screen.findByText('Showing 1 of 60 · Page 2 of 2')).toBeInTheDocument()
    expect(within(await list()).queryByText('To be created')).not.toBeInTheDocument()
  })

  it('does not say that nothing waits while something is to be created', async () => {
    renderAnswer(answer([], { toCreate: [TO_CREATE] }), `${PATH}?type=word`, 'contributor')
    const line = within(await rowOf(LINE))
    expect(line.getByText('Not in the library yet')).toBeInTheDocument()
    expect(line.queryByRole('button')).not.toBeInTheDocument()
    expect(screen.queryByText('No item matches these filters.')).not.toBeInTheDocument()
  })
})

describe('WorklistPage: add what is to be created (Git Issue 41, slice 3)', () => {
  const ADD = 'Add a word tagged “ftm”'
  /** English, whose first game asks for 10 words tagged "ftm"; the library has none. */
  async function renderShort() {
    const mock = createMockApi({ signedInAs: 'admin' })
    const engineSlug = (await mock.api.library.worklist('en')).games[0]?.appId.split(/::?/)[0] ?? ''
    const rule = { key: 'words', label: 'Words', assetType: 'word', filter: { tag: 'ftm' }, minCount: 10, validations: [] } as const
    await mock.api.requirements.save({ engineSlug, coreSlug: null }, { note: '', rules: [rule], baseRevision: null })
    const view = render(PATH, 'admin', mock)
    await userEvent.click(await screen.findByRole('button', { name: ADD }))
    const dialog = within(await screen.findByRole('dialog', { name: 'Add a word' }))
    await dialog.findByLabelText('Text')
    return { ...view, mock, dialog }
  }
  const createWord = async (dialog: ReturnType<typeof within>, text: string) => {
    await userEvent.type(dialog.getByLabelText('Text'), text)
    await userEvent.click(dialog.getByRole('button', { name: 'Create word' }))
  }

  it("creates the item with the line's tag, stays on the page, and lists it to be recorded", async () => {
    const { dialog, router } = await renderShort()
    expect(dialog.getByLabelText('Tags')).toHaveValue('ftm')
    expect(dialog.getByText(/^Up to 10 words tagged “ftm”, for .+\.$/)).toBeInTheDocument()
    await createWord(dialog, 'zebra')
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(await rowOf(/^Up to 9 words tagged “ftm”/)).toBeInTheDocument()
    expect(within(await rowOf(/^zebra /)).getByRole('button', { name: 'Upload the recording of the word zebra' })).toBeInTheDocument()
    expect(router.state.location.pathname).toBe(PATH)
    expect(screen.getByRole('heading', { level: 2, name: 'To record' })).toHaveFocus()
  })

  it.each([
    ['the item exists (409)', 'cat', null, 'Word "cat" already exists in this language'],
    ['the person may not (403)', 'zebra', new ApiError('Editors only', 403), 'Editors only'],
  ])('keeps the dialog open with the reason when %s, and gives focus back on Cancel', async (_name, text, refusal, reason) => {
    const { dialog, mock } = await renderShort()
    if (refusal) jest.spyOn(mock.api.words, 'create').mockRejectedValueOnce(refusal)
    await createWord(dialog, text)
    expect(await dialog.findByRole('alert')).toHaveTextContent(reason)
    expect(dialog.getByLabelText('Text')).toHaveValue(text)
    await userEvent.click(dialog.getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(screen.getByRole('button', { name: ADD })).toHaveFocus())
  })

  it('keeps the dialog open while the item is created, so a late answer cannot close another one', async () => {
    const { dialog, mock } = await renderShort()
    const create = mock.api.words.create
    let answer = (): void => undefined
    jest.spyOn(mock.api.words, 'create').mockImplementationOnce(async (input) => {
      await new Promise<void>((resolve) => (answer = resolve))
      return create(input)
    })
    await createWord(dialog, 'zebra')
    await userEvent.click(dialog.getByRole('button', { name: 'Cancel' }))
    await userEvent.keyboard('{Escape}')
    expect(dialog.getByLabelText('Text')).toHaveValue('zebra')
    act(() => answer())
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(await rowOf(/^zebra /)).toBeInTheDocument()
  })

  it('says that the item can be recorded from the list when its audio was not saved', async () => {
    const { dialog, mock } = await renderShort()
    jest.spyOn(mock.api.words, 'uploadAudio').mockRejectedValueOnce(new ApiError('Server down', 500))
    await userEvent.upload(dialog.getByLabelText('Audio file (optional)'), new File(['id3'], 'a.mp3', { type: 'audio/mpeg' }))
    await createWord(dialog, 'zebra')
    expect(await dialog.findByText('It is in the list now: upload its recording there.')).toBeInTheDocument()
    await userEvent.click(dialog.getByRole('button', { name: 'Done' }))
    expect(await rowOf(/^zebra /)).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 2, name: 'To record' })).toHaveFocus()
  })
})

describe('WorklistPage: upload onto the item (Git Issue 41, US2)', () => {
  const uploadFrom = async (button: string) => {
    await userEvent.click(await screen.findByRole('button', { name: button }))
    await userEvent.upload(screen.getByLabelText('Audio file'), new File(['id3'], 'a.mp3', { type: 'audio/mpeg' }))
    await userEvent.click(screen.getByRole('button', { name: 'Upload recording' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  }

  it('takes the recorded word off the list and moves focus to its heading', async () => {
    const { api } = render(`${PATH}?type=word`)
    await uploadFrom('Upload the recording of the word cat')
    await waitFor(() => expect(screen.queryByRole('row', { name: /^cat / })).not.toBeInTheDocument())
    expect(await rowOf(/^dog /)).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 2, name: 'To record' })).toHaveFocus()
    expect((await api.library.asset(seedIds.word('cat'))).audioState).toBe('linked')
  })

  it('reads from the first page after the last row of the last page is recorded', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    const { total } = await mock.api.library.worklist('en', { type: 'word' })
    for (let n = total; n < 51; n += 1) await mock.api.words.create({ languageCode: 'en', text: `zz${String(n)}`, segments: [] })
    const { router } = render(`${PATH}?type=word&page=2`, 'user', mock)
    expect(await screen.findByText('Showing 1 of 51 · Page 2 of 2')).toBeInTheDocument()
    await uploadFrom('Upload the recording of the word zz9')
    expect(await screen.findByText('Showing 50 of 50')).toBeInTheDocument()
    expect(search(router)).toBe('?type=word')
    expect(screen.getByRole('heading', { level: 2, name: 'To record' })).toHaveFocus()
  })

  it('goes from a later page to the first after an upload, as the rows move up', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    const read = jest.spyOn(mock.api.library, 'worklist').mockResolvedValue(answer([item('cat', { id: seedIds.word('cat') })], { total: 120, offset: 50 }))
    const { router } = render(`${PATH}?page=2`, 'user', mock)
    await screen.findByText('Showing 1 of 120 · Page 2 of 3')
    await uploadFrom('Upload the recording of the word cat')
    await waitFor(() => expect(read).toHaveBeenLastCalledWith('en', { limit: 50, offset: 0 }))
    expect(search(router)).toBe('')
  })

  it('offers no second upload of a recording just saved while the list is read again', async () => {
    const { api } = render(`${PATH}?type=word`)
    const upload = await screen.findByRole('button', { name: 'Upload the recording of the word cat' })
    let arrive: () => void = () => undefined
    const read = api.library.worklist.bind(api.library)
    jest.spyOn(api.library, 'worklist').mockImplementationOnce(async (...args) => {
      await new Promise<void>((resolve) => (arrive = resolve))
      return read(...args)
    })
    await uploadFrom('Upload the recording of the word cat')
    expect(upload).not.toBeInTheDocument()
    expect(within(await rowOf(/^cat /)).getByText('Saved')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Upload the recording of the word dog' })).toBeInTheDocument()
    await act(async () => arrive())
    await waitFor(() => expect(screen.queryByRole('row', { name: /^cat / })).not.toBeInTheDocument())
  })

  it('keeps a letter listed until each of its sounds is recorded', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    const phoneme = (await mock.api.phonemes.list('en')).find((p) => p.label === '/s/')
    if (!phoneme) throw new Error('The seed has no /s/')
    await mock.api.graphemes.addSound(seedIds.grapheme('c'), phoneme.id)
    render(`${PATH}?type=grapheme`, 'user', mock)
    await uploadFrom('Upload the recording of the letter c, sound /k/')
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Upload the recording of the letter c, sound /k/' })).not.toBeInTheDocument())
    expect(screen.getByRole('button', { name: 'Upload the recording of the letter c, sound /s/' })).toBeInTheDocument()
  })

  it('reads the list again when the dialog is closed after a failed upload, so a deleted item leaves', async () => {
    const { api } = render(`${PATH}?type=word`)
    const upload = jest.spyOn(api.words, 'uploadAudio').mockImplementationOnce(async (id) => {
      await api.words.remove(id)
      throw new ApiError('Word not found', 404)
    })
    await userEvent.click(await screen.findByRole('button', { name: 'Upload the recording of the word cat' }))
    await userEvent.upload(screen.getByLabelText('Audio file'), new File(['id3'], 'a.mp3', { type: 'audio/mpeg' }))
    await userEvent.click(screen.getByRole('button', { name: 'Upload recording' }))
    expect(await screen.findByText('Word not found')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(screen.queryByRole('row', { name: /^cat / })).not.toBeInTheDocument())
    expect(await rowOf(/^dog /)).toBeInTheDocument()
    expect(upload).toHaveBeenCalledTimes(1)
    // The button that opened the dialog may be gone: focus goes where it goes after an upload.
    expect(screen.getByRole('heading', { level: 2, name: 'To record' })).toHaveFocus()
  })

  it('says so when the list cannot be read again after an upload, and offers another try', async () => {
    const { api } = render(`${PATH}?type=word`)
    await rowOf(/^cat /)
    jest.spyOn(api.library, 'worklist').mockRejectedValueOnce(new ApiError('Server down', 500))
    await uploadFrom('Upload the recording of the word cat')
    expect(await screen.findByText("Couldn't load the worklist: Server down")).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 2, name: 'To record' })).toHaveFocus()
    expect((await api.library.asset(seedIds.word('cat'))).audioState).toBe('linked')
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await rowOf(/^dog /)).toBeInTheDocument()
    expect(screen.queryByRole('row', { name: /^cat / })).not.toBeInTheDocument()
  })

  it('changes nothing when the dialog is cancelled, and gives focus back to the button', async () => {
    const { api } = render(`${PATH}?type=word`)
    const button = await screen.findByRole('button', { name: 'Upload the recording of the word cat' })
    await userEvent.click(button)
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(button).toHaveFocus())
    expect((await api.library.asset(seedIds.word('cat'))).audioState).toBe('missing')
  })
})

describe('WorklistPage: what each game needs (Git Issue 41, US3)', () => {
  const table = async () => within(await screen.findByRole('region', { name: 'What each game needs in English' })).getAllByRole('row').slice(1)
  const game = (over: Partial<RecordingWorklist['games'][number]>) => ({ ...FOX, status: 'blocking' as const, message: null, short: 0, toRecord: 0, notInLibrary: 0, ...over })

  it('says how many more items each game needs, how many to record and how many the library lacks', async () => {
    renderAnswer(answer([], { games: [game({ short: 15, toRecord: 3, notInLibrary: 12 }), game({ appId: 'b::en', title: 'Sight Words', status: 'complete' })] }))
    expect((await table()).map((row) => row.textContent)).toEqual(['The FoxUp to 15 more3Up to 12', 'Sight WordsNothing more00'])
  })

  it('says why "Items not in the library" can differ from the lines to be created, and nothing without a game', async () => {
    const note = 'These numbers can differ from the lines “To be created”. Phonemes, and items an app must already use, are counted here but have no line. When a text is too long for a game, a line may ask for a new item to replace it, which is not counted here.'
    const { unmount } = renderAnswer(answer([], { games: [game({ short: 15, notInLibrary: 12 })] }))
    expect(within(await screen.findByRole('region', { name: 'What each game needs' })).getByText(note)).toBeInTheDocument()
    unmount()
    renderAnswer(answer([], { games: [] }))
    expect(await screen.findByText('No game is switched on in English.')).toBeInTheDocument()
    expect(screen.queryByText(note)).not.toBeInTheDocument()
  })

  it('says why a check could not run, and that a game without a list is not checked', async () => {
    renderAnswer(answer([], { games: [game({ status: 'check-failed', message: 'the library is locked' }), game({ appId: 'b::en', title: 'Sight Words', status: 'no-requirements' })] }))
    expect((await table()).map((row) => row.textContent)).toEqual([
      "The FoxThe check couldn't run: the library is locked",
      'Sight WordsNo requirements list in use, so nothing is checked',
    ])
  })

  it('says when no game is switched on', async () => {
    renderAnswer(answer([], { games: [] }))
    expect(await screen.findByText('No game is switched on in English.')).toBeInTheDocument()
  })
})
