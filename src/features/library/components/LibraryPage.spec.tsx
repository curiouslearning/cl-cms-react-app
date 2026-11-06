import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'jest-axe'

import type { Role } from '@/shared/api'
import { createMockApi } from '@/shared/api/mock/createMockApi'
import { renderSection } from '@/test/renderSection'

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

  it('has a tab panel labelled by the selected tab', async () => {
    render('/library?tab=words')
    const panel = await screen.findByRole('tabpanel', { name: /^Words/ })
    expect(panel).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: /^Words/ })).toHaveAttribute('aria-controls', panel.id)
  })

  it('moves focus and selection with the arrow keys, Home and End, and writes the tab to the URL (scenario 2)', async () => {
    const { router } = render()
    await screen.findByRole('tab', { name: 'Words 3' })
    screen.getByRole('tab', { name: /^Letters/ }).focus()
    await userEvent.keyboard('{ArrowRight}')
    expect(screen.getByRole('tab', { name: /^Phonemes/ })).toHaveFocus()
    expect(screen.getByRole('tab', { name: /^Phonemes/ })).toHaveAttribute('aria-selected', 'true')
    expect(search(router).get('tab')).toBe('phonemes')
    await userEvent.keyboard('{End}')
    expect(screen.getByRole('tab', { name: /^Sentences/ })).toHaveAttribute('aria-selected', 'true')
    expect(search(router).get('tab')).toBe('sentences')
    await userEvent.keyboard('{Home}')
    expect(search(router).get('tab')).toBe('letters')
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
