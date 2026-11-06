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
