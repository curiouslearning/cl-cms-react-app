import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'jest-axe'

import { renderApp } from '@/app/test/renderApp'
import { ApiError } from '@/shared/api'
import { createMockApi } from '@/shared/api/mock/createMockApi'
import { renderRoute } from '@/test/render'

import { LanguagesPage } from './LanguagesPage'

const render = (role: 'admin' | 'user' | 'contributor') => renderRoute(<LanguagesPage />, { path: '/languages', role })
const row = (code: string) => {
  const cell = screen.getByText(code, { selector: 'code' })
  const tr = cell.closest('tr')
  if (!tr) throw new Error(`no row for ${code}`)
  return within(tr)
}

describe('LanguagesPage (US2)', () => {
  it('lists languages with name, native name, code and script, status, completeness counts and game counts', async () => {
    render('user')
    const table = await screen.findByRole('table')
    const headers = within(table)
      .getAllByRole('columnheader')
      .map((h) => h.textContent)
    expect(headers).toEqual([
      'Language',
      'Status',
      'Letters',
      'Phonemes',
      'Words',
      'Sentences',
      'Games',
      'Actions',
    ])
    const hindi = row('hi').getAllByRole('cell')
    expect(hindi[0]).toHaveTextContent('Hindi')
    expect(hindi[0]).toHaveTextContent('हिन्दी')
    expect(hindi[0]).toHaveTextContent('hi · Latin')
    expect(row('bn').getAllByRole('cell')[0]).toHaveTextContent('bn · Bengali')
    const cells = row('en').getAllByRole('cell')
    expect(cells[1]).toHaveTextContent('Active')
    const counts = cells.slice(2, 6).map((c) => c.textContent)
    expect(counts.every((c) => /^\d+$/.test(c ?? ''))).toBe(true)
    expect(Number(counts[2])).toBeGreaterThan(0)
    // Feed the Monster has a pack in both channels and counts once.
    expect(cells[6]).toHaveTextContent(/^5$/)
  })

  it('shows the status as text from the API config, not by colour alone', async () => {
    render('user')
    await screen.findByRole('table')
    expect(row('zu').getAllByRole('cell')[1]).toHaveTextContent('In setup')
    expect(row('bn').getAllByRole('cell')[1]).toHaveTextContent('Retired')
  })

  it('filters by status with one pressed chip at a time, counting every language', async () => {
    render('user')
    await screen.findByRole('table')
    const group = screen.getByRole('group', { name: 'Filter languages by status' })
    const chips = within(group).getAllByRole('button')
    expect(chips.map((c) => c.textContent)).toEqual(['All (6)', 'In setup (1)', 'Active (4)', 'Retired (1)'])
    expect(chips.map((c) => c.getAttribute('aria-pressed'))).toEqual(['true', 'false', 'false', 'false'])
    await userEvent.click(within(group).getByRole('button', { name: 'Retired (1)' }))
    expect(within(group).getByRole('button', { name: 'Retired (1)' })).toHaveAttribute('aria-pressed', 'true')
    expect(within(group).getByRole('button', { name: 'All (6)' })).toHaveAttribute('aria-pressed', 'false')
    expect(screen.getByText('bn', { selector: 'code' })).toBeInTheDocument()
    expect(screen.queryByText('en', { selector: 'code' })).not.toBeInTheDocument()
    await userEvent.click(within(group).getByRole('button', { name: 'All (6)' }))
    expect(screen.getByText('en', { selector: 'code' })).toBeInTheDocument()
  })

  it('reaches the chips with the keyboard and toggles them with Space', async () => {
    render('user')
    await screen.findByRole('table')
    const group = screen.getByRole('group', { name: 'Filter languages by status' })
    within(group).getByRole('button', { name: 'In setup (1)' }).focus()
    await userEvent.keyboard(' ')
    expect(within(group).getByRole('button', { name: 'In setup (1)' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByText('zu', { selector: 'code' })).toBeInTheDocument()
    expect(screen.queryByText('hi', { selector: 'code' })).not.toBeInTheDocument()
  })

  it('names a filter that matches nothing instead of an empty table', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    for (const l of mock.controls.db.languages) if (l.status === 'retired') l.status = 'active'
    renderRoute(<LanguagesPage />, { path: '/languages', role: 'user', api: mock.api, controls: mock.controls })
    await screen.findByRole('table')
    await userEvent.click(within(screen.getByRole('group', { name: 'Filter languages by status' })).getByRole('button', { name: 'Retired (0)' }))
    expect(screen.getByText('No languages in this status.')).toBeInTheDocument()
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
  })

  it('does not move focus when a chip is clicked after a change (the focus request is spent)', async () => {
    render('user')
    await screen.findByRole('table')
    await userEvent.click(row('zu').getByRole('button', { name: 'Activate zu' }))
    await waitFor(() => expect(row('zu').getAllByRole('cell')[1]).toHaveTextContent('Active'))
    await waitFor(() => expect(document.activeElement).toHaveAttribute('data-language-edit', 'zu'))
    const chip = within(screen.getByRole('group', { name: 'Filter languages by status' })).getByRole('button', { name: 'Retired (1)' })
    await userEvent.click(chip)
    expect(chip).toHaveFocus()
  })

  it('drops the focus request when the reload fails, so nothing moves focus afterwards', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    renderRoute(<LanguagesPage />, { path: '/languages', role: 'user', api: mock.api, controls: mock.controls })
    await screen.findByRole('table')
    const original = mock.api.languages.listWithCounts.bind(mock.api.languages)
    jest.spyOn(mock.api.languages, 'listWithCounts').mockRejectedValueOnce(new ApiError('Down')).mockImplementation(original)
    await userEvent.click(row('zu').getByRole('button', { name: 'Activate zu' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Down')
    await userEvent.click(screen.getByRole('button', { name: 'Try again loading the languages' }))
    const chip = await screen.findByRole('button', { name: 'Retired (1)' })
    await userEvent.click(chip)
    expect(chip).toHaveFocus()
  })

  it('says how word counts relate to the target under the table', async () => {
    render('user')
    await screen.findByRole('table')
    expect(
      screen.getByText('Word counts show items in the language library; the target set is 500–1,000 words per language.'),
    ).toBeInTheDocument()
  })

  it('follows the config: a state label the API renames shows renamed', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    const original = mock.api.stateMachines.get.bind(mock.api.stateMachines)
    jest.spyOn(mock.api.stateMachines, 'get').mockImplementation(async (path) => {
      const config = await original(path)
      return { ...config, states: config.states.map((s) => (s.value === 'draft' ? { ...s, label: 'Setting up' } : s)) }
    })
    renderRoute(<LanguagesPage />, { path: '/languages', role: 'user', api: mock.api, controls: mock.controls })
    await screen.findByRole('table')
    expect(row('zu').getAllByRole('cell')[1]).toHaveTextContent('Setting up')
    expect(screen.getByRole('button', { name: 'Setting up (1)' })).toBeInTheDocument()
  })

  it('has no accessibility violations, with a status filter pressed too', async () => {
    const { container } = render('user')
    await screen.findByRole('table')
    expect(await axe(container)).toHaveNoViolations()
    await userEvent.click(within(screen.getByRole('group', { name: 'Filter languages by status' })).getByRole('button', { name: 'Retired (1)' }))
    expect(await axe(container)).toHaveNoViolations()
  })

  it("links each language's name to its page, for every role (spec 024, AC1)", async () => {
    render('contributor')
    await screen.findByRole('table')
    expect(screen.getByRole('link', { name: 'Swahili' })).toHaveAttribute('href', '/languages/sw')
    expect(screen.getByRole('link', { name: 'Haitian Creole' })).toHaveAttribute('href', '/languages/haitian-creole')
  })

  it('offers add and edit to editors', async () => {
    render('admin')
    await screen.findByRole('table')
    expect(screen.getByRole('link', { name: 'Add language' })).toHaveAttribute('href', '/languages/new')
    expect(screen.getByRole('link', { name: 'Edit sw' })).toHaveAttribute('href', '/languages/sw/edit')
  })

  it('deletes a language without games after confirmation', async () => {
    render('user')
    await screen.findByRole('table')
    await userEvent.click(row('zu').getByRole('button', { name: 'Delete zu' }))
    const dialog = await screen.findByRole('alertdialog', { name: 'Delete language "zu" (Zulu)?' })
    expect(
      within(dialog).getByText(
        'It will disappear from the upload dropdowns, and new content can no longer target this code until it is re-added.',
      ),
    ).toBeInTheDocument()
    await userEvent.click(within(dialog).getByRole('button', { name: 'Delete' }))
    await waitFor(() => expect(screen.queryByText('zu', { selector: 'code' })).not.toBeInTheDocument())
    expect(screen.getByText('Language "zu" deleted')).toBeInTheDocument()
  })

  it('puts focus on the status filter once a deleted language has left the list (Git Issue 150, US6)', async () => {
    render('user')
    await screen.findByRole('table')
    await userEvent.click(row('zu').getByRole('button', { name: 'Delete zu' }))
    await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Delete' }))
    await waitFor(() => expect(screen.queryByText('zu', { selector: 'code' })).not.toBeInTheDocument())
    await waitFor(() => expect(screen.getByRole('group', { name: 'Filter languages by status' })).toHaveFocus())
  })

  it('puts focus on "Add language" when the last language is deleted and the filter goes with the table (Git Issue 150, US6)', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    mock.controls.db.languages = mock.controls.db.languages.filter((l) => l.code === 'zu')
    renderRoute(<LanguagesPage />, { path: '/languages', role: 'user', api: mock.api, controls: mock.controls })
    await screen.findByRole('table')
    await userEvent.click(row('zu').getByRole('button', { name: 'Delete zu' }))
    await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Delete' }))
    expect(await screen.findByText('No languages yet.')).toBeInTheDocument()
    await waitFor(() => expect(screen.getByRole('link', { name: 'Add language' })).toHaveFocus())
  })

  it('keeps the row and its Delete button in focus when the API refuses a delete (Git Issue 150, US6, review)', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    jest.spyOn(mock.api.languages, 'remove').mockRejectedValueOnce(new ApiError('Cannot delete: this language has content'))
    renderRoute(<LanguagesPage />, { path: '/languages', role: 'user', api: mock.api, controls: mock.controls })
    await screen.findByRole('table')
    const button = row('zu').getByRole('button', { name: 'Delete zu' })
    await userEvent.click(button)
    await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Delete' }))
    expect(await screen.findByText('Cannot delete: this language has content')).toBeInTheDocument()
    expect(screen.getByText('zu', { selector: 'code' })).toBeInTheDocument()
    await waitFor(() => expect(button).toHaveFocus())
  })

  it('says why a language cannot be deleted when recordings of it are kept, without calling it empty first (Git Issues 39 and 181)', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    const syllable = await mock.api.syllables.create({ languageCode: 'zu', text: 'ba' })
    await mock.api.syllables.uploadAudio(syllable.id, new File(['id3'], 'ba.mp3', { type: 'audio/mpeg' }))
    await mock.api.syllables.remove(syllable.id)
    renderRoute(<LanguagesPage />, { path: '/languages', role: 'user', api: mock.api, controls: mock.controls })
    await screen.findByRole('table')
    const button = row('zu').getByRole('button', { name: 'Delete zu' })
    expect(button).toHaveAttribute('title', 'Delete this language')
    await userEvent.click(button)
    const dialog = await screen.findByRole('alertdialog')
    expect(dialog).not.toHaveTextContent('no content')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Delete' }))
    expect(await screen.findByText('This language has recordings that are kept; it cannot be deleted; retire it instead')).toBeInTheDocument()
    expect(screen.getByText('zu', { selector: 'code' })).toBeInTheDocument()
  })

  it('keeps the language when the deletion is cancelled', async () => {
    render('user')
    await screen.findByRole('table')
    await userEvent.click(row('zu').getByRole('button', { name: 'Delete zu' }))
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(screen.getByText('zu', { selector: 'code' })).toBeInTheDocument()
  })

  it('disables deleting a language that has games and explains why', async () => {
    render('user')
    await screen.findByRole('table')
    const button = row('sw').getByRole('button', { name: 'Delete sw' })
    expect(button).toBeDisabled()
    expect(button).toHaveAttribute(
      'title',
      'Cannot delete: this language has 2 games. Remove its content first; once it has library snapshots (a Publish takes one), it can only be retired.',
    )
  })

  it('is read-only for contributors', async () => {
    render('contributor')
    await screen.findByRole('table')
    expect(screen.getByText('Contributors have read-only access to languages.')).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Add language' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Delete/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /Edit/ })).not.toBeInTheDocument()
  })

  it('shows a load failure in place of the table', async () => {
    const { api, controls } = createMockApi({ signedInAs: 'user' })
    const failing = {
      ...api,
      languages: { ...api.languages, listWithCounts: () => Promise.reject(new ApiError('Database unavailable')) },
    }
    renderRoute(<LanguagesPage />, { path: '/languages', api: failing, controls, requireSession: true })
    expect(await screen.findByRole('alert')).toHaveTextContent('Database unavailable')
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
  })

  it('retries both the list and the config from one button when the config cannot be loaded', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    const get = jest.spyOn(mock.api.stateMachines, 'get').mockRejectedValueOnce(new ApiError('Config unavailable'))
    renderRoute(<LanguagesPage />, { path: '/languages', api: mock.api, controls: mock.controls, requireSession: true })
    expect(await screen.findByRole('alert')).toHaveTextContent('Config unavailable')
    await userEvent.click(screen.getByRole('button', { name: 'Try again loading the languages' }))
    expect(await screen.findByRole('table')).toBeInTheDocument()
    expect(get).toHaveBeenCalledTimes(2)
  })
})

describe('LanguagesPage and the header\'s language picker (spec 007, T036)', () => {
  beforeEach(() => window.localStorage.clear())
  afterAll(() => window.localStorage.clear())

  const picker = () => screen.findByRole('combobox', { name: 'Language' })
  const deleteZulu = async () => {
    await screen.findByRole('table')
    await userEvent.click(row('zu').getByRole('button', { name: 'Delete zu' }))
    await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Delete' }))
    await waitFor(() => expect(screen.queryByText('zu', { selector: 'code' })).not.toBeInTheDocument())
  }

  it('drops a deleted language from the picker at once, without a navigation', async () => {
    const { router } = renderApp({ url: '/languages', signedInAs: 'user' })
    expect(within(await picker()).getByRole('option', { name: 'Zulu (zu)' })).toBeInTheDocument()
    await deleteZulu()
    await waitFor(() => expect(screen.queryByRole('option', { name: 'Zulu (zu)' })).not.toBeInTheDocument())
    expect(router.state.location.pathname).toBe('/languages')
  })

  it('falls back to English when the chosen language is deleted', async () => {
    renderApp({ url: '/languages', signedInAs: 'user' })
    await userEvent.selectOptions(await picker(), 'zu')
    await deleteZulu()
    await waitFor(async () => expect(await picker()).toHaveValue('en'))
  })

  it('shows an added or renamed language in the picker', async () => {
    renderApp({ url: '/languages/new', signedInAs: 'user' })
    const card = within(await screen.findByRole('region', { name: 'Add language' }))
    await userEvent.type(card.getByLabelText('Language code'), 'yo')
    await userEvent.type(card.getByLabelText('Display name'), 'Yoruba')
    await userEvent.click(card.getByRole('button', { name: 'Create language' }))
    expect(await within(await picker()).findByRole('option', { name: 'Yoruba (yo)' })).toBeInTheDocument()
  })
})
