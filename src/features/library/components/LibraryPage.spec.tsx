import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'jest-axe'

import type { Role } from '@/shared/api'
import { createMockApi } from '@/shared/api/mock/createMockApi'
import { seedIds } from '@/shared/api/mock/seed'
import { renderSection } from '@/test/renderSection'
import { quotedName } from '@/test/names'

import { SEARCH_DEBOUNCE_MS } from './AssetFilterBar'
import { LibraryPage } from './LibraryPage'

const routes = [{ path: '/library', element: <LibraryPage /> }]
const render = (url = '/library', role: Role = 'user', mock = createMockApi({ signedInAs: role }), language = 'en') =>
  renderSection(routes, { url, role, mock, language, picker: false })
const tabs = () => within(screen.getByRole('tablist', { name: 'Asset types' })).getAllByRole('tab')
/** The "Showing X of N" status (the toaster has a status region too). */
const shown = () => screen.getAllByRole('status').find((e) => /^Showing/.test(e.textContent ?? ''))
const search = (router: { state: { location: { search: string } } }) => new URLSearchParams(router.state.location.search)

describe('LibraryPage: header and tabs (spec 016, US1)', () => {
  afterEach(() => jest.restoreAllMocks())

  it('shows the heading and a tab list named "Asset types" with each count; the first tab is selected (scenario 1)', async () => {
    render()
    expect(await screen.findByRole('heading', { level: 1, name: 'Language library' })).toBeInTheDocument()
    expect(screen.getByText(/Everything specific to one language/)).toBeInTheDocument()
    expect(await screen.findByRole('combobox', { name: 'Language' })).toBeInTheDocument()
    await waitFor(() => expect(tabs().map((t) => t.textContent)).toEqual(['Letters & sounds 26', 'Phonemes 25', 'Syllables 3', 'Words 3', 'Sentences 2']))
    expect(tabs().map((t) => t.getAttribute('aria-selected'))).toEqual(['true', 'false', 'false', 'false', 'false'])
    expect(screen.getByRole('tab', { name: 'Words 3' })).toBeInTheDocument()
  })

  it.each(['user', 'contributor'] as const)('links to the recording worklist for a %s (Git Issue 41)', async (role) => {
    render('/library', role)
    expect(await screen.findByRole('link', { name: 'Recording worklist' })).toHaveAttribute('href', '/library/worklist')
  })

  it('has a tab panel labelled by the selected tab', async () => {
    render('/library?tab=words')
    const panel = await screen.findByRole('tabpanel', { name: /^Words/ })
    expect(panel).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: /^Words/ })).toHaveAttribute('aria-controls', panel.id)
  })

  it('moves focus with the arrow keys, Home and End, and selects the tab with Enter or Space, writing it to the URL (scenario 2, T027)', async () => {
    const { router } = render()
    await screen.findByRole('tab', { name: 'Words 3' })
    screen.getByRole('tab', { name: /^Letters/ }).focus()
    await userEvent.keyboard('{ArrowRight}')
    expect(screen.getByRole('tab', { name: /^Phonemes/ })).toHaveFocus()
    expect(screen.getByRole('tab', { name: /^Phonemes/ })).toHaveAttribute('aria-selected', 'false')
    expect(search(router).get('tab')).toBeNull()
    await userEvent.keyboard('{Enter}')
    expect(screen.getByRole('tab', { name: /^Phonemes/ })).toHaveAttribute('aria-selected', 'true')
    expect(search(router).get('tab')).toBe('phonemes')
    await userEvent.keyboard('{End}')
    expect(screen.getByRole('tab', { name: /^Sentences/ })).toHaveFocus()
    expect(search(router).get('tab')).toBe('phonemes')
    await userEvent.keyboard(' ')
    expect(screen.getByRole('tab', { name: /^Sentences/ })).toHaveAttribute('aria-selected', 'true')
    expect(search(router).get('tab')).toBe('sentences')
    await userEvent.keyboard('{Home}{Enter}')
    expect(search(router).get('tab')).toBe('letters')
    // Each tab is a history entry.
    await router.navigate(-1)
    expect(search(router).get('tab')).toBe('sentences')
    // One tab stop: only the selected tab is in the tab order.
    expect(tabs().map((t) => t.tabIndex)).toEqual([0, -1, -1, -1, -1])
  })

  it('selects the tab named in the URL and keeps the rest of the view in it (scenario 3)', async () => {
    const { router } = render('/library?tab=words&audio=missing&usedBy=none&q=kit&page=2&asset=abc')
    await screen.findByRole('tab', { name: /^Words/ })
    expect(screen.getByRole('tab', { name: /^Words/ })).toHaveAttribute('aria-selected', 'true')
    expect(Object.fromEntries(search(router))).toEqual({ tab: 'words', audio: 'missing', usedBy: 'none', q: 'kit', page: '2', asset: 'abc' })
  })

  it('clears the filters, page and selection when the tab changes', async () => {
    const { router } = render('/library?tab=words&audio=missing&q=kit&page=2&asset=abc')
    await userEvent.click(await screen.findByRole('tab', { name: /^Sentences/ }))
    expect(Object.fromEntries(search(router))).toEqual({ tab: 'sentences' })
  })

  it('uses the defaults for unknown values in the URL, without an error (scenario 4)', async () => {
    render('/library?tab=nope&audio=maybe&usedBy=&page=-1')
    await screen.findByRole('tab', { name: /^Letters/ })
    expect(screen.getByRole('tab', { name: /^Letters/ })).toHaveAttribute('aria-selected', 'true')
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('shows tabs without counts and a Retry when the summary fails; the rest stays usable (scenario 6)', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    const real = mock.api.library.summary
    const summary = jest.spyOn(mock.api.library, 'summary').mockRejectedValueOnce(new Error('boom'))
    render('/library', 'user', mock)
    expect(await screen.findByRole('alert')).toHaveTextContent("Couldn't load the counts: boom")
    expect(tabs().map((t) => t.textContent)).toEqual(['Letters & sounds', 'Phonemes', 'Syllables', 'Words', 'Sentences'])
    await userEvent.click(screen.getByRole('tab', { name: 'Words' }))
    summary.mockImplementation(real)
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
    await waitFor(() => expect(screen.getByRole('tab', { name: 'Words 3' })).toBeInTheDocument())
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('reloads the counts for another language, back to page 1 with nothing selected (scenario 7)', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    const view = renderSection([{ path: '/library', element: <LibraryPage /> }], { url: '/library?tab=words&page=3&asset=abc', role: 'user', mock, language: 'en', picker: false })
    await screen.findByRole('tab', { name: 'Words 3' })
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Language' }), 'sw')
    await waitFor(() => expect(tabs().map((t) => t.textContent)).toEqual(['Letters & sounds 0', 'Phonemes 0', 'Syllables 0', 'Words 0', 'Sentences 0']))
    expect(Object.fromEntries(search(view.router))).toEqual({ tab: 'words' })
  })

  it('asks for page 1 of another language, never for its old page (T027)', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    const assets = jest.spyOn(mock.api.library, 'assets')
    renderSection([{ path: '/library', element: <LibraryPage /> }], { url: '/library?tab=words&page=3&asset=abc', role: 'user', mock, language: 'en', picker: false })
    await screen.findByRole('tab', { name: 'Words 3' })
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Language' }), 'sw')
    await waitFor(() => expect(tabs().map((t) => t.textContent)).toContain('Words 0'))
    const forSwahili = assets.mock.calls.map(([q]) => q).filter((q) => q.language === 'sw')
    expect(forSwahili.length).toBeGreaterThan(0)
    expect(forSwahili.every((q) => q.offset === 0)).toBe(true)
  })

  it('has no accessibility violations', async () => {
    const { container } = render()
    await screen.findByRole('tab', { name: 'Words 3' })
    expect(await axe(container)).toHaveNoViolations()
  })
})

describe('LibraryPage: filter bar (spec 016, US2)', () => {
  afterEach(() => jest.restoreAllMocks())

  const lastQuery = (spy: jest.SpyInstance) => spy.mock.lastCall?.[0] as Record<string, unknown>

  it('asks for the list with the language, type and paging, and shows "Showing X of N · no snapshot yet" (scenarios 1, 4)', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    const assets = jest.spyOn(mock.api.library, 'assets')
    render('/library?tab=words', 'user', mock)
    await waitFor(() => expect(shown()).toHaveTextContent('Showing 3 of 3 · no snapshot yet'))
    expect(lastQuery(assets)).toEqual({ language: 'en', type: 'word', limit: 50, offset: 0 })
  })

  it('shows the latest snapshot id in mono once there is one', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    await mock.api.library.createSnapshot('en')
    render('/library?tab=words', 'user', mock)
    expect(await screen.findByText(/^en-\d{4}-\d{2}-\d{2}\.1$/)).toBeInTheDocument()
    expect(shown()).toHaveTextContent(/Showing 3 of 3 · snapshot en-/)
  })

  it('chooses "Audio missing": the request and the URL carry it and the page returns to 1', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    await mock.api.words.uploadAudio((await mock.api.words.list('en'))[0]?.id ?? '', new File(['a'], 'a.mp3', { type: 'audio/mpeg' }))
    const assets = jest.spyOn(mock.api.library, 'assets')
    const { router } = render('/library?tab=words&page=2', 'user', mock)
    await waitFor(() => expect(shown()).toBeDefined())
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Audio' }), 'missing')
    await waitFor(() => expect(lastQuery(assets)).toEqual({ language: 'en', type: 'word', audio: 'missing', limit: 50, offset: 0 }))
    expect(Object.fromEntries(search(router))).toEqual({ tab: 'words', audio: 'missing' })
    await waitFor(() => expect(shown()).toHaveTextContent('Showing 2 of 2'))
  })

  it('offers the apps in "Used by" and sends the app id, or "none"', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    const assets = jest.spyOn(mock.api.library, 'assets')
    const { router } = render('/library', 'user', mock)
    const usedBy = await screen.findByRole('combobox', { name: 'Used by' })
    await waitFor(() => expect(within(usedBy).getAllByRole('option').map((o) => o.textContent)).toContain('FTM references preview'))
    await userEvent.selectOptions(usedBy, 'FTM references preview')
    await waitFor(() => expect(lastQuery(assets)).toMatchObject({ usedBy: expect.any(String) }))
    expect(search(router).get('usedBy')).toBe(lastQuery(assets)['usedBy'])
    await userEvent.selectOptions(usedBy, 'none')
    await waitFor(() => expect(lastQuery(assets)).toMatchObject({ usedBy: 'none' }))
  })

  it('searches 300 ms after typing stops: the request and the URL carry q', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    const assets = jest.spyOn(mock.api.library, 'assets')
    const { router } = render('/library?tab=words', 'user', mock)
    await waitFor(() => expect(shown()).toBeDefined())
    await userEvent.type(screen.getByRole('searchbox', { name: 'Search by text' }), 'CA')
    await waitFor(() => expect(search(router).get('q')).toBe('CA'))
    await waitFor(() => expect(shown()).toHaveTextContent('Showing 1 of 1'))
    expect(lastQuery(assets)).toMatchObject({ q: 'CA' })
    expect(assets.mock.calls.filter(([q]) => q.q !== undefined)).toHaveLength(1)
  })

  it('announces once per result set: its text does not change while a request is pending', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    const real = mock.api.library.assets.bind(mock.api.library)
    let release: () => void = () => undefined
    const gate = new Promise<void>((resolve) => (release = resolve))
    const assets = jest.spyOn(mock.api.library, 'assets')
    render('/library?tab=words', 'user', mock)
    await waitFor(() => expect(shown()).toHaveTextContent('Showing 3 of 3'))
    assets.mockImplementation(async (query) => {
      await gate
      return real(query)
    })
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Audio' }), 'missing')
    expect(shown()).toHaveTextContent('Showing 3 of 3')
    release()
    await waitFor(() => expect(shown()).toHaveTextContent('Showing 3 of 3'))
  })

  it('shows a usedBy the API refuses (400) with its message and Clear filters, which empties the filters', async () => {
    const { router } = render('/library?tab=words&audio=linked&usedBy=gone&q=x')
    expect(await screen.findByRole('alert')).toHaveTextContent('usedBy: "gone" is not an app')
    await userEvent.click(screen.getByRole('button', { name: 'Clear filters' }))
    await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument())
    expect(Object.fromEntries(search(router))).toEqual({ tab: 'words' })
    expect(screen.getByRole('searchbox')).toHaveValue('')
  })
})

const mp3 = () => new File(['a'], 'a.mp3', { type: 'audio/mpeg' })
const table = () => screen.findByRole('table')
const rowOf = (text: string) => {
  const button = screen.getByRole('button', { name: text })
  const tr = button.closest('tr')
  if (!tr) throw new Error(`no row for ${text}`)
  return within(tr)
}

describe('LibraryPage: the table (spec 016, US1 and US2)', () => {
  afterEach(() => jest.restoreAllMocks())

  // Git Issue 83: the seeded word "map" has a recording an AI client sent, waiting for review.
  it('marks the row of an item with a draft waiting, and "Draft waiting" in the filter finds it', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    const assets = jest.spyOn(mock.api.library, 'assets')
    const { router } = render('/library?tab=words', 'user', mock)
    await table()
    expect(rowOf('map').getByText('Draft waiting')).toBeInTheDocument()
    expect(rowOf('cat').queryByText('Draft waiting')).not.toBeInTheDocument()
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Drafts' }), 'pending')
    await waitFor(() => expect(assets).toHaveBeenLastCalledWith({ language: 'en', type: 'word', mediaDrafts: 'pending', limit: 50, offset: 0 }))
    expect(Object.fromEntries(search(router))).toEqual({ tab: 'words', mediaDrafts: 'pending' })
    await waitFor(() => expect(shown()).toHaveTextContent('Showing 1 of 1'))
  })

  // Git Issue 40: the seeded letter "c" has a problem.
  it('says the review state of each row, and the filter finds and clears it', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    const assets = jest.spyOn(mock.api.library, 'assets')
    const { router } = render('/library', 'user', mock)
    await table()
    expect(rowOf('c').getByText('Problem found')).toBeInTheDocument()
    expect(rowOf('e').getByText('Not reviewed')).toBeInTheDocument()
    // The seeded d changed after its review.
    expect(rowOf('d').getByText('Changed since its review')).toBeInTheDocument()
    expect(rowOf('c').queryByText('Changed since its review')).not.toBeInTheDocument()
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Review' }), 'problemFound')
    await waitFor(() => expect(assets).toHaveBeenLastCalledWith({ language: 'en', type: 'grapheme', review: 'problemFound', limit: 50, offset: 0 }))
    expect(Object.fromEntries(search(router))).toEqual({ tab: 'letters', review: 'problemFound' })
    await waitFor(() => expect(shown()).toHaveTextContent('Showing 1 of 1'))
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Review' }), 'Changed since its review')
    await waitFor(() => expect(assets).toHaveBeenLastCalledWith({ language: 'en', type: 'grapheme', review: 'changed', limit: 50, offset: 0 }))
    await waitFor(() => expect(within(screen.getByRole('table')).queryByText('Problem found')).not.toBeInTheDocument())
    expect(rowOf('d').getByText('Native reviewed')).toBeInTheDocument()
    await userEvent.type(screen.getByRole('searchbox', { name: 'Search by text' }), 'zz')
    await userEvent.click(await screen.findByRole('button', { name: 'Clear filters' }))
    await waitFor(() => expect(Object.fromEntries(search(router))).toEqual({ tab: 'letters' }))
  })

  it('drops a row that no longer matches the review filter, and a last page left empty, while the panel keeps the item', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    const { items, total } = await mock.api.library.assets({ language: 'en', type: 'word' })
    for (let n = total; n <= 50; n += 1) await mock.api.words.create({ languageCode: 'en', text: `zz ${String(n).padStart(2, '0')}`, segments: [] })
    expect(items.length).toBeLessThan(50)
    const { router } = render('/library?tab=words&review=notReviewed&page=2', 'user', mock)
    await table()
    await waitFor(() => expect(shown()).toHaveTextContent(/^Showing 1 of 51.*Page 2 of 2$/))
    await userEvent.click(rowOf('zz 50').getByRole('button', { name: 'zz 50' }))
    const review = within(await screen.findByRole('region', { name: 'Review status' }))
    await userEvent.click(review.getByRole('button', { name: 'Review: zz 50' }))
    await userEvent.selectOptions(review.getByRole('combobox', { name: 'State' }), 'aiChecked')
    await userEvent.click(review.getByRole('button', { name: 'Save review' }))
    await waitFor(() => expect(shown()).toHaveTextContent(/^Showing 50 of 50.*Page 1 of 1$/))
    expect(search(router).get('page')).toBeNull()
    expect(within(await table()).queryByRole('button', { name: 'zz 50' })).not.toBeInTheDocument()
    expect(review.getAllByText('AI checked', { selector: ':not(option)' })).toHaveLength(2)
    expect(review.getByRole('button', { name: 'Save review' })).toHaveFocus()
  })

  it('shows a state set in the panel on the row too (Git Issue 40)', async () => {
    render('/library?tab=words')
    await table()
    await userEvent.click(rowOf('cat').getByRole('button', { name: 'cat' }))
    const review = within(await screen.findByRole('region', { name: 'Review status' }))
    await userEvent.click(review.getByRole('button', { name: 'Review: cat' }))
    await userEvent.selectOptions(review.getByRole('combobox', { name: 'State' }), 'aiChecked')
    await userEvent.click(review.getByRole('button', { name: 'Save review' }))
    await waitFor(() => expect(rowOf('cat').getByText('AI checked')).toBeInTheDocument())
  })

  it('lists a tab’s items with the type’s column, audio and used by; the second line is "gloss · /pronunciation/"', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    await mock.api.words.uploadAudio((await mock.api.words.list('en'))[0]?.id ?? '', mp3())
    render('/library?tab=words', 'user', mock)
    const t = within(await table())
    expect(t.getAllByRole('columnheader').map((h) => h.textContent)).toEqual(['Word', 'Audio', 'Review', 'Used by'])
    expect(t.getAllByRole('button', { name: /^(cat|dog|map)$/ }).map((b) => b.textContent)).toEqual([
      'cat“a small furry pet” · /k æ t/',
      'dog“a loyal pet that barks” · /d ɒ ɡ/',
      'map“a drawing of a place” · /m æ p/',
    ])
    expect(rowOf('cat').getByRole('button', { name: 'Play cat' })).toBeInTheDocument()
    expect(rowOf('cat').getByText('Audio linked')).toBeInTheDocument()
    expect(rowOf('dog').queryByRole('button', { name: 'Play dog' })).not.toBeInTheDocument()
    expect(rowOf('dog').getByText('Audio missing')).toBeInTheDocument()
    expect(rowOf('dog').getByText('Not used yet')).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 2, name: 'Words' })).toBeInTheDocument()
  })

  it('has no second line when there is neither a gloss nor a pronunciation, and shows "1 app" for a used letter', async () => {
    render('/library?tab=letters')
    await table()
    expect(rowOf('a').getByRole('button').textContent).toBe('a')
    expect(rowOf('c').getByText('1 app')).toBeInTheDocument()
    expect(rowOf('a').queryByRole('button', { name: /^Play/ })).not.toBeInTheDocument()
  })

  it('selects a row by clicking its button or the row, and by Enter and Space, writing asset to the URL (scenarios 1, 3)', async () => {
    const { router } = render('/library?tab=words')
    await table()
    const dog = screen.getByRole('button', { name: 'dog' })
    await userEvent.click(dog)
    const dogId = search(router).get('asset')
    expect(dogId).toBeTruthy()
    expect(dog).toHaveAttribute('aria-current', 'true')
    expect(screen.getByRole('button', { name: 'cat' })).not.toHaveAttribute('aria-current')
    await userEvent.click(rowOf('map').getByText('Not used yet'))
    expect(screen.getByRole('button', { name: 'map' })).toHaveAttribute('aria-current', 'true')
    screen.getByRole('button', { name: 'cat' }).focus()
    await userEvent.keyboard('{Enter}')
    expect(screen.getByRole('button', { name: 'cat' })).toHaveAttribute('aria-current', 'true')
    screen.getByRole('button', { name: 'dog' }).focus()
    await userEvent.keyboard(' ')
    expect(search(router).get('asset')).toBe(dogId)
    expect(screen.getByRole('button', { name: 'dog' })).toHaveAttribute('aria-current', 'true')
  })

  it('opens the selected item in the panel named "Asset detail", and says to select one before that', async () => {
    render('/library?tab=words')
    const aside = within(await screen.findByRole('complementary', { name: 'Asset detail' }))
    expect(aside.getByText('Select an item to see its details.')).toBeInTheDocument()
    await userEvent.click(await screen.findByRole('button', { name: 'cat' }))
    expect(await aside.findByRole('heading', { level: 3, name: 'cat' })).toBeInTheDocument()
    expect(aside.getByText('en.word.cat')).toBeInTheDocument()
  })

  it('keeps the panel open for an item the filters hide', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    const cat = (await mock.api.words.list('en'))[0]
    render(`/library?tab=words&q=zzz&asset=${cat?.id ?? ''}`, 'user', mock)
    const aside = within(await screen.findByRole('complementary', { name: 'Asset detail' }))
    expect(await aside.findByRole('heading', { level: 3, name: 'cat' })).toBeInTheDocument()
    expect(await screen.findByText('No items match these filters')).toBeInTheDocument()
  })

  it('highlights the selected row from the URL', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    const cat = (await mock.api.words.list('en'))[0]
    render(`/library?tab=words&asset=${cat?.id ?? ''}`, 'user', mock)
    await table()
    expect(screen.getByRole('button', { name: 'cat' })).toHaveAttribute('aria-current', 'true')
    expect(screen.getByRole('button', { name: 'cat' }).closest('tr')).toHaveClass('Mui-selected')
  })

  it('says there are none for a language without items, with a hint for editors only (scenario 5)', async () => {
    const { unmount } = render('/library?tab=words', 'user', undefined, 'sw')
    expect(await screen.findByText('No words in Swahili yet')).toBeInTheDocument()
    expect(screen.getByText('Add or upload to create one.')).toBeInTheDocument()
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
    unmount()
    render('/library?tab=sentences', 'contributor', undefined, 'sw')
    expect(await screen.findByText('No sentences in Swahili yet')).toBeInTheDocument()
    expect(screen.queryByText('Add or upload to create one.')).not.toBeInTheDocument()
  })

  it('replaces the table by "No items match these filters" with Clear filters when nothing matches (US2 scenario 6)', async () => {
    const { router } = render('/library?tab=words&q=zzz&audio=linked')
    expect(await screen.findByText('No items match these filters')).toBeInTheDocument()
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Clear filters' }))
    expect(await table()).toBeInTheDocument()
    expect(Object.fromEntries(search(router))).toEqual({ tab: 'words' })
  })

  it('shows the list’s error with Try again while the tabs and filters stay usable (US1 scenario 6)', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    jest.spyOn(mock.api.library, 'assets').mockRejectedValueOnce(new Error('boom'))
    render('/library?tab=words', 'user', mock)
    expect(await screen.findByText("Couldn't load the words: boom")).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: /^Words/ })).toBeInTheDocument()
    expect(screen.getByRole('combobox', { name: 'Audio' })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await table()).toBeInTheDocument()
  })

  it('does not carry a search still waiting for its pause into the next tab (T027)', async () => {
    const { router } = render('/library?tab=words')
    await table()
    await userEvent.type(screen.getByRole('searchbox', { name: 'Search by text' }), 'ca')
    await userEvent.click(screen.getByRole('tab', { name: /^Syllables/ }))
    await new Promise((resolve) => setTimeout(resolve, SEARCH_DEBOUNCE_MS + 150))
    expect(search(router).get('tab')).toBe('syllables')
    expect(search(router).get('q')).toBeNull()
    expect(screen.getByRole('searchbox', { name: 'Search by text' })).toHaveValue('')
  })

  it('hides the earlier rows and the summary when the next request fails, showing only the error (T027)', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    render('/library?tab=words', 'user', mock)
    await table()
    expect(shown()).toBeDefined()
    jest.spyOn(mock.api.library, 'assets').mockRejectedValueOnce(new Error('boom'))
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Audio' }), 'linked')
    expect(await screen.findByText("Couldn't load the words: boom")).toBeInTheDocument()
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
    expect(shown()).toBeUndefined()
  })

  it('pages with Previous and Next ("Page p of q", focus stays, disabled at the ends) (US2 scenario 5)', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    for (let i = 0; i < 120; i += 1) await mock.api.words.create({ languageCode: 'en', text: `w${String(i).padStart(3, '0')}`, segments: [] })
    const { router } = render('/library?tab=words', 'user', mock)
    await table()
    expect(screen.getByText('Page 1 of 3')).toBeInTheDocument()
    expect(shown()).toHaveTextContent('Showing 50 of 123')
    const previous = screen.getByRole('button', { name: 'Previous' })
    const next = screen.getByRole('button', { name: 'Next' })
    expect(previous).toHaveAttribute('aria-disabled', 'true')
    await userEvent.click(previous)
    expect(search(router).get('page')).toBeNull()
    await userEvent.click(next)
    expect(await screen.findByText('Page 2 of 3')).toBeInTheDocument()
    expect(search(router).get('page')).toBe('2')
    expect(next).toHaveFocus()
    expect(previous).not.toHaveAttribute('aria-disabled')
    await userEvent.click(next)
    expect(await screen.findByText('Page 3 of 3')).toBeInTheDocument()
    expect(shown()).toHaveTextContent('Showing 23 of 123')
    expect(next).toHaveAttribute('aria-disabled', 'true')
    expect(next).toHaveFocus()
    await userEvent.click(next)
    expect(search(router).get('page')).toBe('3')
  })

  it('keeps the previous rows on screen, marked busy, while the next page loads', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    const real = mock.api.library.assets.bind(mock.api.library)
    for (let i = 0; i < 60; i += 1) await mock.api.words.create({ languageCode: 'en', text: `w${String(i).padStart(3, '0')}`, segments: [] })
    const assets = jest.spyOn(mock.api.library, 'assets')
    render('/library?tab=words', 'user', mock)
    await table()
    let release: () => void = () => undefined
    const gate = new Promise<void>((resolve) => (release = resolve))
    assets.mockImplementation(async (query) => {
      await gate
      return real(query)
    })
    await userEvent.click(screen.getByRole('button', { name: 'Next' }))
    expect(screen.getByRole('button', { name: 'cat' })).toBeInTheDocument()
    expect(screen.getByRole('table').closest('[aria-busy="true"]')).not.toBeNull()
    release()
    await waitFor(() => expect(screen.queryByRole('button', { name: 'cat' })).not.toBeInTheDocument())
    expect(screen.getByText('Page 2 of 2')).toBeInTheDocument()
  })

  describe('playing from a row (US3 scenario 2)', () => {
    class FakeAudio {
      static instances: FakeAudio[] = []
      static fail = false
      onended: (() => void) | null = null
      onerror: (() => void) | null = null
      paused = false
      readonly src: string
      constructor(src: string) {
        this.src = src
        FakeAudio.instances.push(this)
      }
      play() {
        return FakeAudio.fail ? Promise.reject(new Error('no')) : Promise.resolve()
      }
      pause() {
        this.paused = true
      }
    }
    const original = window.Audio
    beforeEach(() => {
      FakeAudio.instances = []
      FakeAudio.fail = false
      window.Audio = FakeAudio as unknown as typeof Audio
    })
    afterEach(() => {
      window.Audio = original
    })

    it('plays, becomes "Pause cat", and starting another item stops the first', async () => {
      const mock = createMockApi({ signedInAs: 'user' })
      const [cat, dog] = await mock.api.words.list('en')
      await mock.api.words.uploadAudio(cat?.id ?? '', mp3())
      await mock.api.words.uploadAudio(dog?.id ?? '', mp3())
      render('/library?tab=words', 'user', mock)
      await table()
      await userEvent.click(screen.getByRole('button', { name: 'Play cat' }))
      expect(screen.getByRole('button', { name: 'Pause cat' })).toBeInTheDocument()
      expect(FakeAudio.instances[0]?.src).toMatch(/^data:audio\/mpeg/)
      await userEvent.click(screen.getByRole('button', { name: 'Play dog' }))
      expect(screen.getByRole('button', { name: 'Play cat' })).toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Pause dog' })).toBeInTheDocument()
      expect(FakeAudio.instances[0]?.paused).toBe(true)
      await userEvent.click(screen.getByRole('button', { name: 'Pause dog' }))
      expect(screen.getByRole('button', { name: 'Play dog' })).toBeInTheDocument()
    })

    it('shares one playback between a row and the panel: the panel player follows the row and starting one stops the other (T026)', async () => {
      const mock = createMockApi({ signedInAs: 'user' })
      const [cat, dog] = await mock.api.words.list('en')
      await mock.api.words.uploadAudio(cat?.id ?? '', mp3())
      await mock.api.words.uploadAudio(dog?.id ?? '', mp3())
      render(`/library?tab=words&asset=${cat?.id ?? ''}`, 'user', mock)
      await table()
      const aside = within(screen.getByRole('complementary', { name: 'Asset detail' }))
      await userEvent.click(await aside.findByRole('button', { name: 'Play audio of cat' }))
      expect(screen.getByRole('button', { name: 'Pause cat' })).toBeInTheDocument()
      expect(aside.getByRole('button', { name: 'Pause audio of cat' })).toBeInTheDocument()
      await userEvent.click(screen.getByRole('button', { name: 'Play dog' }))
      expect(aside.getByRole('button', { name: 'Play audio of cat' })).toBeInTheDocument()
      expect(FakeAudio.instances[0]?.paused).toBe(true)
      await userEvent.click(aside.getByRole('button', { name: 'Play audio of cat' }))
      expect(screen.getByRole('button', { name: 'Play dog' })).toBeInTheDocument()
      expect(FakeAudio.instances.filter((a) => !a.paused)).toHaveLength(1)
    })

    it.each([
      ['a tab change', async () => userEvent.click(screen.getByRole('tab', { name: /^Letters/ }))],
      ['a filter change', async () => userEvent.selectOptions(screen.getByRole('combobox', { name: 'Audio' }), 'linked')],
      ['a page change', async () => userEvent.click(screen.getByRole('button', { name: 'Next' }))],
    ])('stops the sound on %s (T026)', async (_name, act) => {
      const mock = createMockApi({ signedInAs: 'user' })
      for (let i = 0; i < 60; i += 1) await mock.api.words.create({ languageCode: 'en', text: `w${String(i).padStart(3, '0')}`, segments: [] })
      await mock.api.words.uploadAudio((await mock.api.words.list('en'))[0]?.id ?? '', mp3())
      render('/library?tab=words', 'user', mock)
      await table()
      await userEvent.click(screen.getByRole('button', { name: 'Play cat' }))
      expect(FakeAudio.instances[0]?.paused).toBe(false)
      await act()
      await waitFor(() => expect(FakeAudio.instances[0]?.paused).toBe(true))
    })

    it('stops the sound when the selection is removed (T026)', async () => {
      const mock = createMockApi({ signedInAs: 'user' })
      const cat = (await mock.api.words.list('en'))[0]
      await mock.api.words.uploadAudio(cat?.id ?? '', mp3())
      render(`/library?tab=words&asset=${cat?.id ?? ''}`, 'user', mock)
      await table()
      await userEvent.click(screen.getByRole('button', { name: 'Play cat' }))
      expect(FakeAudio.instances[0]?.paused).toBe(false)
      await userEvent.click(await within(screen.getByRole('complementary', { name: 'Asset detail' })).findByRole('button', { name: 'Delete' }))
      await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Delete' }))
      await waitFor(() => expect(FakeAudio.instances[0]?.paused).toBe(true))
    })

    it('reports a file that cannot be played in a polite status next to the table, and nothing else breaks', async () => {
      const mock = createMockApi({ signedInAs: 'user' })
      await mock.api.words.uploadAudio((await mock.api.words.list('en'))[0]?.id ?? '', mp3())
      render('/library?tab=words', 'user', mock)
      await table()
      FakeAudio.fail = true
      await userEvent.click(screen.getByRole('button', { name: 'Play cat' }))
      await waitFor(() => expect(screen.getAllByRole('status').map((s) => s.textContent)).toContain('Couldn’t play the audio of cat'))
      expect(screen.getByRole('button', { name: 'Play cat' })).toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'dog' })).toBeInTheDocument()
    })
  })

  it.each(['letters', 'phonemes', 'syllables', 'words', 'sentences'])('has no accessibility violations on the %s tab with rows', async (tab) => {
    const { container } = render(`/library?tab=${tab}`)
    await table()
    expect(await axe(container)).toHaveNoViolations()
  })
})

describe('LibraryPage: add or upload (spec 016, US4)', () => {
  afterEach(() => jest.restoreAllMocks())

  it('offers "Add or upload" to editors; a contributor sees the read-only note instead (scenario 9)', async () => {
    const { unmount } = render('/library?tab=words')
    expect(await screen.findByRole('button', { name: 'Add or upload' })).toBeInTheDocument()
    expect(screen.queryByText('Contributors have read-only access to the library.')).not.toBeInTheDocument()
    unmount()
    render('/library?tab=words', 'contributor')
    expect(await screen.findByText('Contributors have read-only access to the library.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Add or upload' })).not.toBeInTheDocument()
  })

  it('adds an item of the current tab: counts and list reload and the new item is selected (scenario 1)', async () => {
    const { router } = render('/library?tab=words')
    await userEvent.click(await screen.findByRole('button', { name: 'Add or upload' }))
    const dialog = within(await screen.findByRole('dialog', { name: 'Add a word' }))
    await userEvent.type(await dialog.findByLabelText('Text'), 'bat')
    await userEvent.click(dialog.getByRole('button', { name: 'Create word' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(await screen.findByRole('tab', { name: 'Words 4' })).toBeInTheDocument()
    await waitFor(() => expect(screen.getByRole('button', { name: 'bat' })).toHaveAttribute('aria-current', 'true'))
    expect(search(router).get('asset')).toBeTruthy()
    expect(await within(screen.getByRole('complementary', { name: 'Asset detail' })).findByRole('heading', { level: 3, name: 'bat' })).toBeInTheDocument()
  })

  it('opens the dialog of each tab’s type', async () => {
    render('/library?tab=sentences')
    await userEvent.click(await screen.findByRole('button', { name: 'Add or upload' }))
    expect(await screen.findByRole('dialog', { name: 'Add a sentence' })).toBeInTheDocument()
  })
})

describe('LibraryPage: edit (spec 016, US4 scenario 4)', () => {
  afterEach(() => jest.restoreAllMocks())

  it('updates the row and the panel in place after saving, keeping the page and the selection', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    const cat = (await mock.api.words.list('en'))[0]
    const { router } = render(`/library?tab=words&asset=${cat?.id ?? ''}`, 'user', mock)
    const aside = within(await screen.findByRole('complementary', { name: 'Asset detail' }))
    await userEvent.click(await aside.findByRole('button', { name: 'Edit' }))
    const dialog = within(await screen.findByRole('dialog', { name: 'Edit word' }))
    await userEvent.clear(await dialog.findByLabelText('Gloss'))
    await userEvent.type(dialog.getByLabelText('Gloss'), 'a purring pet')
    await userEvent.click(dialog.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    await waitFor(() => expect(screen.getByRole('button', { name: 'cat' })).toHaveTextContent('“a purring pet” · /k æ t/'))
    expect(await aside.findByText('“a purring pet”')).toBeInTheDocument()
    expect(aside.getByText('/k æ t/')).toBeInTheDocument()
    expect(search(router).get('asset')).toBe(cat?.id)
  })

  it('shows no Edit button to a contributor', async () => {
    const mock = createMockApi({ signedInAs: 'contributor' })
    const cat = (await mock.api.words.list('en'))[0]
    render(`/library?tab=words&asset=${cat?.id ?? ''}`, 'contributor', mock)
    const aside = within(await screen.findByRole('complementary', { name: 'Asset detail' }))
    await aside.findByRole('heading', { level: 3, name: 'cat' })
    expect(aside.queryByRole('button', { name: 'Edit' })).not.toBeInTheDocument()
  })
})

describe('LibraryPage: audio actions in the panel (spec 016, US4 scenario 5)', () => {
  afterEach(() => jest.restoreAllMocks())

  it('uploads audio for a word: the panel and the row show it; removing it moves focus to Upload audio', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    const cat = (await mock.api.words.list('en'))[0]
    render(`/library?tab=words&asset=${cat?.id ?? ''}`, 'user', mock)
    const aside = within(await screen.findByRole('complementary', { name: 'Asset detail' }))
    expect(await aside.findByText('No audio yet')).toBeInTheDocument()
    await userEvent.setup({ applyAccept: false }).upload(await aside.findByLabelText('Choose the audio of cat file'), mp3())
    expect(await aside.findByRole('button', { name: 'Play audio of cat' })).toBeInTheDocument()
    expect(await screen.findByRole('button', { name: 'Play cat' })).toBeInTheDocument()
    expect(rowOf('cat').getByText('Audio linked')).toBeInTheDocument()
    await userEvent.click(aside.getByRole('button', { name: 'Remove audio' }))
    await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Remove' }))
    await waitFor(() => expect(rowOf('cat').getByText('Audio missing')).toBeInTheDocument())
    await waitFor(() => expect(aside.getByRole('button', { name: 'Upload audio' })).toHaveFocus())
    expect(aside.getByText('No audio yet')).toBeInTheDocument()
  })
})

describe('LibraryPage: delete (spec 016, US4 scenarios 6, 7)', () => {
  afterEach(() => jest.restoreAllMocks())

  const confirmDelete = async (aside: ReturnType<typeof within>, title: string) => {
    await userEvent.click(await aside.findByRole('button', { name: 'Delete' }))
    await userEvent.click(within(await screen.findByRole('alertdialog', { name: quotedName(title) })).getByRole('button', { name: 'Delete' }))
  }

  it('deletes the selected item: the selection clears, counts and list reload, focus moves to the list', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    const dog = (await mock.api.words.list('en'))[1]
    const { router } = render(`/library?tab=words&asset=${dog?.id ?? ''}`, 'user', mock)
    const aside = within(await screen.findByRole('complementary', { name: 'Asset detail' }))
    await aside.findByRole('heading', { level: 3, name: 'dog' })
    await confirmDelete(aside, 'Delete word "dog"?')
    await waitFor(() => expect(screen.queryByRole('button', { name: 'dog' })).not.toBeInTheDocument())
    expect(search(router).get('asset')).toBeNull()
    expect(await screen.findByRole('tab', { name: 'Words 2' })).toBeInTheDocument()
    expect(await aside.findByText('Select an item to see its details.')).toBeInTheDocument()
    await waitFor(() => expect(screen.getByRole('heading', { level: 2, name: 'Words' })).toHaveFocus())
  })

  it('refuses a referenced letter with the notice, and "Show where" moves focus to Used by', async () => {
    render(`/library?tab=letters&asset=${seedIds.grapheme('c')}`)
    const aside = within(await screen.findByRole('complementary', { name: 'Asset detail' }))
    await aside.findByRole('heading', { level: 3, name: 'c' })
    await confirmDelete(aside, 'Delete letter "c"?')
    expect(await aside.findByText(/is used by 2 contents and can’t be deleted/)).toBeInTheDocument()
    await userEvent.click(aside.getByRole('button', { name: 'Show where' }))
    expect(aside.getByRole('heading', { level: 3, name: 'Used by' })).toHaveFocus()
    expect(screen.getByRole('button', { name: 'c' })).toBeInTheDocument()
  })

  it('falls back to the last page that has items when the deletion empties the current one', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    for (let i = 0; i < 47; i += 1) await mock.api.words.create({ languageCode: 'en', text: `w${String(i).padStart(3, '0')}`, segments: [] })
    // 3 + 47 = 50 words; one more makes a second page of one.
    const extra = await mock.api.words.create({ languageCode: 'en', text: 'zzz', segments: [] })
    const { router } = render(`/library?tab=words&page=2&asset=${extra.id}`, 'user', mock)
    const aside = within(await screen.findByRole('complementary', { name: 'Asset detail' }))
    await aside.findByRole('heading', { level: 3, name: 'zzz' })
    await confirmDelete(aside, 'Delete word "zzz"?')
    await waitFor(() => expect(search(router).get('page')).toBeNull())
    expect(await screen.findByText('Page 1 of 1')).toBeInTheDocument()
    expect(await screen.findByRole('button', { name: 'cat' })).toBeInTheDocument()
  })

  it('shows no Delete button to a contributor', async () => {
    const mock = createMockApi({ signedInAs: 'contributor' })
    const cat = (await mock.api.words.list('en'))[0]
    render(`/library?tab=words&asset=${cat?.id ?? ''}`, 'contributor', mock)
    const aside = within(await screen.findByRole('complementary', { name: 'Asset detail' }))
    await aside.findByRole('heading', { level: 3, name: 'cat' })
    expect(aside.queryByRole('button', { name: 'Delete' })).not.toBeInTheDocument()
  })
})

describe('LibraryPage: snapshots (spec 016, US5)', () => {
  afterEach(() => jest.restoreAllMocks())

  it('takes a snapshot: the status says so and the filter bar shows the new id (scenario 1)', async () => {
    render('/library?tab=words')
    await waitFor(() => expect(shown()).toHaveTextContent('· no snapshot yet'))
    await userEvent.click(await screen.findByRole('button', { name: 'Take snapshot' }))
    await waitFor(() => expect(shown()).toHaveTextContent(/· snapshot en-\d{4}-\d{2}-\d{2}\.1 · Page 1 of 1$/))
    await waitFor(() => expect(screen.getAllByRole('status').some((e) => /^Snapshot .* created$/.test(e.textContent ?? ''))).toBe(true))
  })

  it('shows a contributor no snapshot button', async () => {
    render('/library?tab=words', 'contributor')
    await screen.findByText('Contributors have read-only access to the library.')
    expect(screen.queryByRole('button', { name: 'Take snapshot' })).not.toBeInTheDocument()
  })
})
