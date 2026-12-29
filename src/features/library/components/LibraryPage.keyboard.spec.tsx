import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import type { Role } from '@/shared/api'
import { createMockApi } from '@/shared/api/mock/createMockApi'
import { seedIds } from '@/shared/api/mock/seed'
import { renderSection } from '@/test/renderSection'

import { LibraryPage } from './LibraryPage'

const routes = [{ path: '/library', element: <LibraryPage /> }]
const render = (url: string, role: Role = 'user', mock = createMockApi({ signedInAs: role })) => renderSection(routes, { url, role, mock, language: 'en', picker: false })
const search = (router: { state: { location: { search: string } } }) => new URLSearchParams(router.state.location.search)

/** The keyboard-only walk of US1 to US3 (spec 016, FR-041): nothing here uses the pointer. */
describe('LibraryPage by keyboard alone (spec 016, T020)', () => {
  afterEach(() => jest.restoreAllMocks())

  it('reaches the tabs, the filters, a row, its play button and the panel’s "Used by", all with the keyboard', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    const c = (await mock.api.graphemes.list('en')).find((g) => g.text === 'c')
    await mock.api.graphemes.uploadSoundAudio(c?.id ?? '', c?.sounds[0]?.id ?? '', new File(['id3'], 'c.mp3', { type: 'audio/mpeg' }))
    jest.spyOn(window.HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined)
    const { router } = render('/library', 'user', mock)

    // Tabs: one tab stop, arrows move and select.
    const letters = await screen.findByRole('tab', { name: /^Letters/ })
    await waitFor(() => expect(letters.textContent).toMatch(/\d/))
    letters.focus()
    await userEvent.keyboard('{ArrowRight}{ArrowLeft}')
    expect(letters).toHaveFocus()
    expect(search(router).get('tab')).toBeNull()

    // Filters: Tab reaches the audio, drafts and "Used by" selects and the search box; typing filters the list.
    await userEvent.tab()
    expect(screen.getByRole('combobox', { name: 'Audio' })).toHaveFocus()
    await userEvent.tab()
    expect(screen.getByRole('combobox', { name: 'Drafts' })).toHaveFocus()
    await userEvent.tab()
    expect(screen.getByRole('combobox', { name: 'Review' })).toHaveFocus()
    await userEvent.tab()
    expect(screen.getByRole('combobox', { name: 'Used by' })).toHaveFocus()
    await userEvent.tab()
    const searchbox = screen.getByRole('searchbox', { name: 'Search by text' })
    expect(searchbox).toHaveFocus()
    await userEvent.keyboard('c')
    await waitFor(() => expect(search(router).get('q')).toBe('c'))
    const row = await screen.findByRole('button', { name: 'c' })

    // A row: Tab to its button, Enter selects it; its audio plays from the keyboard.
    await waitFor(() => expect(within(screen.getByRole('table')).getAllByRole('button', { name: /^(Play )?c/ }).length).toBeGreaterThan(0))
    row.focus()
    await userEvent.keyboard('{Enter}')
    expect(row).toHaveAttribute('aria-current', 'true')
    expect(search(router).get('asset')).toBe(seedIds.grapheme('c'))
    const aside = within(screen.getByRole('complementary', { name: 'Asset detail' }))
    const soundPlay = await aside.findByRole('button', { name: 'Play c /k/' })
    soundPlay.focus()
    await userEvent.keyboard(' ')
    expect(await aside.findByRole('button', { name: 'Pause c /k/' })).toBeInTheDocument()

    // The panel: Delete (the confirmation opens on Cancel, so Tab then Enter confirms) leads to "Show where", which moves
    // focus to "Used by".
    const del = await aside.findByRole('button', { name: 'Delete' })
    del.focus()
    await userEvent.keyboard('{Enter}')
    const dialog = await screen.findByRole('alertdialog')
    expect(within(dialog).getByRole('button', { name: 'Cancel' })).toHaveFocus()
    await userEvent.tab()
    await userEvent.keyboard('{Enter}')
    const where = await aside.findByRole('button', { name: 'Show where' })
    where.focus()
    await userEvent.keyboard('{Enter}')
    expect(aside.getByRole('heading', { level: 3, name: 'Used by' })).toHaveFocus()
  })

  it('selects and plays a word row from the keyboard, with the play button before the next row', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    await mock.api.words.uploadAudio((await mock.api.words.list('en'))[0]?.id ?? '', new File(['id3'], 'cat.mp3', { type: 'audio/mpeg' }))
    class FakeAudio {
      onended: (() => void) | null = null
      onerror: (() => void) | null = null
      play() {
        return Promise.resolve()
      }
      pause() {}
    }
    const original = window.Audio
    window.Audio = FakeAudio as unknown as typeof Audio
    try {
      render('/library?tab=words', 'user', mock)
      const cat = await screen.findByRole('button', { name: 'cat' })
      cat.focus()
      await userEvent.tab()
      expect(screen.getByRole('button', { name: 'Play cat' })).toHaveFocus()
      await userEvent.keyboard('{Enter}')
      expect(await screen.findByRole('button', { name: 'Pause cat' })).toHaveFocus()
      await userEvent.tab()
      expect(screen.getByRole('button', { name: 'dog' })).toHaveFocus()
    } finally {
      window.Audio = original
    }
  })

  describe('select, then act (T025)', () => {
    it('moves focus to the detail heading and announces it when a row is selected by keyboard', async () => {
      render('/library?tab=words')
      const cat = await screen.findByRole('button', { name: 'cat' })
      cat.focus()
      await userEvent.keyboard('{Enter}')
      const aside = within(screen.getByRole('complementary', { name: 'Asset detail' }))
      const heading = await aside.findByRole('heading', { level: 3, name: 'cat' })
      await waitFor(() => expect(heading).toHaveFocus())
      expect(heading).toHaveAttribute('tabindex', '-1')
      await waitFor(() => expect(within(screen.getByRole('complementary', { name: 'Asset detail' })).getByRole('status')).toHaveTextContent('Details: cat'))
    })

    it('does the same for Space', async () => {
      render('/library?tab=words')
      const dog = await screen.findByRole('button', { name: 'dog' })
      dog.focus()
      await userEvent.keyboard(' ')
      const heading = await within(screen.getByRole('complementary', { name: 'Asset detail' })).findByRole('heading', { level: 3, name: 'dog' })
      await waitFor(() => expect(heading).toHaveFocus())
    })

    it('leaves focus where it is when the row is selected with the mouse', async () => {
      render('/library?tab=words')
      const cat = await screen.findByRole('button', { name: 'cat' })
      await userEvent.click(cat)
      const heading = await within(screen.getByRole('complementary', { name: 'Asset detail' })).findByRole('heading', { level: 3, name: 'cat' })
      expect(heading).not.toHaveFocus()
      expect(cat).toHaveFocus()
      expect(within(screen.getByRole('complementary', { name: 'Asset detail' })).getByRole('status')).toBeEmptyDOMElement()
    })
  })
})
