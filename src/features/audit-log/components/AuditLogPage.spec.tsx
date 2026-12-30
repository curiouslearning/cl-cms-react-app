import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'jest-axe'

import { renderApp, type RenderAppOptions } from '@/app/test/renderApp'
import type { AccessChange, AuditEntry } from '@/shared/api'

const open = (url = '/audit-log', options: RenderAppOptions = {}) => renderApp({ url, signedInAs: 'admin', ...options })
const filterGroup = () => screen.getByRole('group', { name: 'Filter' })
const table = () => screen.findByRole('table')
/** The rows' first cells, top to bottom. */
const rows = async () => within(await table()).getAllByRole('row').slice(1)

/** `count` changes, a minute apart; the newest is `n1`. */
const many = (count: number): AuditEntry[] =>
  Array.from({ length: count }, (_, i) => ({
    id: `n${String(i + 1)}`,
    kind: 'change',
    outcome: 'succeeded',
    at: new Date(Date.UTC(2026, 9, 1, 12, 0) - i * 60_000).toISOString(),
    actor: { userId: 'u1', email: 'someone@example.org' },
    revision: null,
    rollbackOf: null,
    languages: [],
    manifests: [],
    reason: null,
    change: { via: 'session', operation: `PATCH /api/n/${String(i + 1)}`, path: null, records: [], status: 200, tokenId: null, access: null },
    recordType: 'language',
  }))

describe('AuditLogPage: the list (Git Issue 171, US1)', () => {
  it('lists the entries newest first: what, kind of record, who, when and the outcome in words', async () => {
    open()
    expect(within(await table()).getAllByRole('columnheader').map((h) => h.textContent)).toEqual(['What', 'Kind of record', 'Who', 'When', 'Outcome'])
    const [newest] = await rows()
    if (!newest) throw new Error('no rows')
    expect(newest).toHaveTextContent('Promote to QA')
    expect(newest).toHaveTextContent('haitian-creole')
    expect(newest).toHaveTextContent('Manifests')
    expect(newest).toHaveTextContent('admin@curiouslearning.org')
    expect(within(newest).getByText('Succeeded')).toBeInTheDocument()
    expect(newest.querySelector('time')).toHaveAttribute('datetime', '2026-09-29T16:45:00.000Z')
    expect(screen.getByText('Failed')).toBeInTheDocument()
    expect(screen.getByText('Showing 6 of 6 · Page 1 of 1')).toBeInTheDocument()
  })

  it('keeps the columns readable, so a narrow screen scrolls the table sideways: an email and an operation wrap between words, a time not at all', async () => {
    open()
    const [newest] = await rows()
    if (!newest) throw new Error('no rows')
    const [what, , who, when] = within(newest).getAllByRole('cell')
    expect(who?.innerHTML).toBe('admin<wbr>@curiouslearning<wbr>.org')
    expect(getComputedStyle(when?.firstElementChild as Element).whiteSpace).toBe('nowrap')
    expect(getComputedStyle(what?.firstElementChild as Element).minWidth).toBe('9rem')
    expect(screen.getByRole('button', { name: 'Change library_upsert_assets' }).innerHTML).toContain('library_<wbr>upsert_<wbr>assets')
    expect(screen.getByRole('region', { name: 'Audit log entries' })).toHaveAttribute('tabindex', '0')
  })

  it('shows 50 a page; Next and Previous move between them, in the address', async () => {
    const { router } = open('/audit-log', { beforeRender: (c) => (c.db.auditEntries = many(51)) })
    expect(await rows()).toHaveLength(50)
    expect(screen.getByRole('button', { name: 'Previous' })).toHaveAttribute('aria-disabled', 'true')
    await userEvent.click(screen.getByRole('button', { name: 'Next' }))
    await waitFor(async () => expect(await rows()).toHaveLength(1))
    expect(screen.getByText('PATCH /api/n/51')).toBeInTheDocument()
    expect(router.state.location.search).toBe('?page=2')
    expect(screen.getByRole('button', { name: 'Next' })).toHaveAttribute('aria-disabled', 'true')
    await userEvent.click(screen.getByRole('button', { name: 'Previous' }))
    await waitFor(async () => expect(await rows()).toHaveLength(50))
  })

  it('numbers the page of the entries on screen while the next one loads', async () => {
    const { api } = open('/audit-log', { beforeRender: (c) => (c.db.auditEntries = many(51)) })
    await rows()
    const second = await api.auditLog.list({ limit: 50, offset: 50 })
    let answer: () => void = () => undefined
    jest.spyOn(api.auditLog, 'list').mockReturnValueOnce(new Promise((resolve) => (answer = () => resolve(second))))
    await userEvent.click(screen.getByRole('button', { name: 'Next' }))
    expect(screen.getByText('Showing 50 of 51 · Page 1 of 2')).toBeInTheDocument()
    expect(screen.getByText('Page 1 of 2')).toBeInTheDocument()
    answer()
    expect(await screen.findByText('Showing 1 of 51 · Page 2 of 2')).toBeInTheDocument()
    expect(await rows()).toHaveLength(1)
  })

  it.each([
    ["the next page's entries", '?page=2', 51, () => userEvent.click(screen.getByRole('button', { name: 'Next' }))],
    ["a filter's entries", '?record=language', 1, () => userEvent.selectOptions(screen.getByRole('combobox', { name: 'Kind of record' }), 'Languages')],
  ] as const)('opens nothing from the rows on screen while %s load, and opens one once loaded (Git Issue 181)', async (_what, address, first, ask) => {
    const { api, router } = open('/audit-log', { beforeRender: (c) => (c.db.auditEntries = many(51)) })
    await rows()
    const next = await api.auditLog.list({ limit: 50, offset: first - 1 })
    let answer: () => void = () => undefined
    jest.spyOn(api.auditLog, 'list').mockReturnValueOnce(new Promise((resolve) => (answer = () => resolve(next))))
    await ask()
    const button = screen.getByRole('button', { name: 'Change PATCH /api/n/1' })
    expect(button).toHaveAttribute('aria-disabled', 'true')
    const body = button.closest('tbody') as HTMLElement
    expect(body).toHaveStyle({ opacity: '0.5' })
    await userEvent.click(button)
    await userEvent.click(screen.getAllByText('someone@example.org')[0] as HTMLElement)
    button.focus()
    expect(button).toHaveFocus()
    await userEvent.keyboard('{Enter}')
    expect(router.state.location.search).toBe(address)
    expect(screen.getByText('Select an entry to see what changed.')).toBeInTheDocument()
    expect(await axe(await table())).toHaveNoViolations()
    answer()
    const name = `Change PATCH /api/n/${String(first)}`
    await waitFor(() => expect(screen.getByRole('button', { name })).not.toHaveAttribute('aria-disabled'))
    expect(body).not.toHaveStyle({ opacity: '0.5' })
    await userEvent.click(screen.getByRole('button', { name }))
    expect(await screen.findByRole('heading', { name: 'Change' })).toBeInTheDocument()
  })

  it('says when the page in the address is past the last, with a way back', async () => {
    open('/audit-log?page=9')
    expect(await screen.findByText('There is no page 9')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'First page' }))
    expect(await rows()).toHaveLength(6)
    expect(filterGroup()).toHaveFocus()
  })

  it('says when nothing is recorded yet', async () => {
    open('/audit-log', { beforeRender: (c) => (c.db.auditEntries = []) })
    expect(await screen.findByText('Nothing recorded yet')).toBeInTheDocument()
  })

  it('says why the log could not load, and tries again', async () => {
    const { api } = open('/languages')
    await screen.findByRole('heading', { level: 1, name: 'Languages' })
    const list = jest.spyOn(api.auditLog, 'list').mockRejectedValueOnce(new Error('The database is away'))
    await userEvent.click(screen.getByRole('button', { name: 'Advanced' }))
    await userEvent.click(screen.getByRole('link', { name: 'Audit log' }))
    expect(await screen.findByRole('alert')).toHaveTextContent("Couldn't load the audit log: The database is away")
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await rows()).toHaveLength(6)
    expect(list).toHaveBeenCalledTimes(2)
  })

  it.each(['user', 'contributor'] as const)('is not for a %s: no request is sent', async (role) => {
    const { api } = renderApp({ url: '/audit-log', signedInAs: role })
    const list = jest.spyOn(api.auditLog, 'list')
    expect(await screen.findByRole('heading', { name: /not authorized|permission/i })).toBeInTheDocument()
    expect(list).not.toHaveBeenCalled()
  })
})

describe('AuditLogPage: the filters (Git Issue 171, US2)', () => {
  const operations = async () => (await rows()).map((r) => r.querySelector('td')?.textContent)
  const EDITOR = '00000000-0000-4000-8000-000000000003'
  const FORMER = '00000000-0000-4000-8000-000000000005'

  it('narrows to one person, deactivated people included, and to one kind of record', async () => {
    const { router } = open('/audit-log?page=1')
    await rows()
    const person = screen.getByRole('combobox', { name: 'Person' })
    await within(person).findByRole('option', { name: 'former@partner.org (deactivated)' })
    await userEvent.selectOptions(person, FORMER)
    await waitFor(async () => expect(await operations()).toEqual(['ChangePATCH /api/words/{id}']))
    await userEvent.selectOptions(person, EDITOR)
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Kind of record' }), 'Library and UI text')
    await waitFor(async () => expect(await operations()).toEqual(['Changelibrary_upsert_assets']))
    expect(router.state.location.search).toBe(`?person=${EDITOR}&record=library`)
    expect(screen.getByText('Showing 1 of 1 · Page 1 of 1')).toBeInTheDocument()
  })

  it('narrows to days; a day still being typed asks for nothing, and clearing it takes the filter away', async () => {
    const { api } = open()
    await rows()
    const list = jest.spyOn(api.auditLog, 'list')
    const from = screen.getByLabelText('From')
    fireEvent.change(from, { target: { value: '0002-09-28' } })
    expect(from).toHaveValue('0002-09-28')
    expect(list).not.toHaveBeenCalled()
    fireEvent.change(from, { target: { value: '2026-09-28' } })
    await waitFor(async () => expect(await rows()).toHaveLength(2))
    fireEvent.change(from, { target: { value: '' } })
    await waitFor(async () => expect(await rows()).toHaveLength(6))
  })

  it('shows the day in use again when a day is left unfinished', async () => {
    open('/audit-log?from=2026-09-28')
    expect(await rows()).toHaveLength(2)
    const from = screen.getByLabelText('From')
    const to = screen.getByLabelText('To')
    fireEvent.change(from, { target: { value: '0202-09-28' } })
    fireEvent.change(to, { target: { value: '0002-09-29' } })
    fireEvent.blur(from)
    fireEvent.blur(to)
    expect(from).toHaveValue('2026-09-28')
    expect(to).toHaveValue('')
    expect(await rows()).toHaveLength(2)
  })

  it('says so when the first day is after the last, and asks for nothing', async () => {
    const { api } = open('/audit-log?from=2026-09-10')
    await rows()
    const list = jest.spyOn(api.auditLog, 'list')
    fireEvent.change(screen.getByLabelText('To'), { target: { value: '2026-09-09' } })
    expect(await screen.findByRole('alert')).toHaveTextContent('The first day is after the last day')
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
    expect(list).not.toHaveBeenCalled()
  })

  it('goes back to page 1 when a filter changes', async () => {
    const { router } = open('/audit-log?page=2', { beforeRender: (c) => (c.db.auditEntries = many(51)) })
    await rows()
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Kind of record' }), 'Languages')
    await waitFor(async () => expect(await rows()).toHaveLength(50))
    expect(router.state.location.search).toBe('?record=language')
  })

  it('says when nothing matches, and Clear filters shows everything again', async () => {
    const { router } = open('/audit-log?person=gone&record=cohort')
    expect(await screen.findByText('No entries match these filters')).toBeInTheDocument()
    // A person no longer listed stays chosen, by the id in the address; a kind the API does not take is no filter.
    expect(screen.getByRole('combobox', { name: 'Person' })).toHaveDisplayValue('gone')
    expect(screen.getByRole('combobox', { name: 'Kind of record' })).toHaveDisplayValue('Any kind of record')
    await userEvent.click(screen.getByRole('button', { name: 'Clear filters' }))
    expect(await rows()).toHaveLength(6)
    expect(router.state.location.search).toBe('')
    expect(filterGroup()).toHaveFocus()
  })

  it('offers Clear filters when a filtered log could not load, and not when nothing is filtered', async () => {
    const { api } = open()
    await rows()
    jest.spyOn(api.auditLog, 'list').mockRejectedValueOnce(new Error('Refused')).mockRejectedValueOnce(new Error('Still refused'))
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Kind of record' }), 'Languages')
    expect(await screen.findByRole('alert')).toHaveTextContent("Couldn't load the audit log: Refused")
    await userEvent.click(screen.getByRole('button', { name: 'Clear filters' }))
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('Still refused'))
    expect(filterGroup()).toHaveFocus()
    expect(screen.queryByRole('button', { name: 'Clear filters' })).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await rows()).toHaveLength(6)
  })

  it('still lists the entries when the people could not load, and says so', async () => {
    const { api } = open('/languages')
    await screen.findByRole('heading', { level: 1, name: 'Languages' })
    jest.spyOn(api.users, 'list').mockRejectedValueOnce(new Error('No people'))
    await userEvent.click(screen.getByRole('button', { name: 'Advanced' }))
    await userEvent.click(screen.getByRole('link', { name: 'Audit log' }))
    expect(await screen.findByRole('alert')).toHaveTextContent("Couldn't load the people: No people")
    expect(await rows()).toHaveLength(6)
  })
})

describe('AuditLogPage: an open entry (Git Issue 171, US3)', () => {
  const panel = async () => within(await screen.findByRole('complementary', { name: 'Entry detail' }))
  /** The panel's facts, as "name: value". */
  const facts = async () => (await panel()).getAllByRole('term').map((t) => `${t.textContent}: ${t.nextElementSibling?.textContent ?? ''}`)

  it('shows a change whole: how, the operation, the address, the records and the status, and that values are not kept', async () => {
    const { router } = open()
    expect((await panel()).getByText('Select an entry to see what changed.')).toBeInTheDocument()
    await rows()
    await userEvent.click(screen.getByRole('button', { name: /POST \/api\/languages\/\{code\}\/status/ }))
    expect(await (await panel()).findByRole('heading', { name: 'Change' })).toBeInTheDocument()
    const shown = await facts()
    expect(shown).toEqual(
      expect.arrayContaining([
        'Who: admin@curiouslearning.org',
        'Kind of record: Languages',
        'Outcome: Succeeded',
        'How: Signed in to the CMS',
        'Operation: POST /api/languages/{code}/status',
        'Address: /api/languages/haitian-creole/status',
        'Records: haitian-creole',
        'Status: 200',
      ]),
    )
    expect(shown.some((f) => f.startsWith('Token'))).toBe(false)
    expect((await panel()).getByText('The log says which records this change touched. It does not keep the values from before or after it.')).toBeInTheDocument()
    expect(shown.some((f) => f.startsWith('Access'))).toBe(false)
    expect(router.state.location.search).toBe('?entry=audit-5')
    expect(screen.getByRole('button', { name: /POST \/api\/languages/ })).toHaveAttribute('aria-current', 'true')
  })

  describe("a change of a person's access (Git Issue 178)", () => {
    const withAccess = (access: AccessChange): RenderAppOptions => ({
      beforeRender: (c) =>
        (c.db.auditEntries = many(1).map((e) => ({ ...e, recordType: 'user', change: e.change && { ...e.change, operation: 'PATCH /api/users/{email}', access } }))),
    })
    const change = { before: { role: 'user', reviewLanguages: [] }, after: { role: 'asset-reviewer', reviewLanguages: ['sw', 'gone', 'en'] } }
    const access = async () => (await facts()).filter((f) => f.startsWith('Access'))

    it('shows it in words, a language gone from the CMS by its code, and says that only these values are kept', async () => {
      open('/audit-log?entry=n1', withAccess(change))
      await rows()
      await waitFor(async () =>
        expect(await access()).toEqual(['Access: Role and languages changed', 'Access before: User', 'Access after: Asset reviewer: English (en), gone, Swahili (sw)']),
      )
      expect((await panel()).getByText('The log keeps the role and languages shown here, and no other values from before or after this change.')).toBeInTheDocument()
      expect((await panel()).queryByText(/does not keep/)).not.toBeInTheDocument()
      expect(await axe(await screen.findByRole('complementary', { name: 'Entry detail' }))).toHaveNoViolations()
    })

    it('names the person by their email beside the record that holds only their id (Git Issue 200)', async () => {
      let person = { id: '', email: '' }
      open('/audit-log?entry=n1', {
        beforeRender: (c) => {
          person = c.db.users[1] ?? person
          c.db.auditEntries = many(1).map((e) => ({
            ...e,
            recordType: 'user',
            change: e.change && { ...e.change, operation: 'PATCH /api/users/{email}', records: [person.id], access: change },
          }))
        },
      })
      await rows()
      expect(person.email).not.toBe('')
      await waitFor(async () => expect(await facts()).toEqual(expect.arrayContaining([`Person: ${person.email}`, `Records: ${person.id}`])))
    })

    it("shows a role it does not know by the API's name, and asks for no languages when the entry holds none", async () => {
      const { api } = open('/audit-log', withAccess({ before: { role: 'auditor', reviewLanguages: [] }, after: null }))
      await rows()
      const list = jest.spyOn(api.languages, 'list')
      await userEvent.click(screen.getByRole('button', { name: /PATCH \/api\/users/ }))
      await (await panel()).findByRole('heading', { name: 'Change' })
      expect(await access()).toEqual(['Access: Removed', 'Access before: auditor', 'Access after: No access'])
      expect(list).not.toHaveBeenCalled()
    })

    it('shows the languages by their codes when their names cannot be loaded', async () => {
      const { api } = open('/audit-log', withAccess(change))
      await rows()
      const list = jest.spyOn(api.languages, 'list').mockRejectedValue(new Error('No languages'))
      await userEvent.click(screen.getByRole('button', { name: /PATCH \/api\/users/ }))
      await waitFor(() => expect(list).toHaveBeenCalledTimes(1))
      // Once the failure has arrived: while the names load the codes show too.
      await act(async () => {
        await expect(list.mock.results[0]?.value).rejects.toThrow('No languages')
      })
      expect(await access()).toContain('Access after: Asset reviewer: en, gone, sw')
      expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    })
  })

  it('shows the token of a change made with one, and no address or status for MCP', async () => {
    open('/audit-log?entry=audit-4')
    await rows()
    const shown = await facts()
    expect(shown).toEqual(expect.arrayContaining(['How: With a token, by an AI client (MCP)', 'Token: tok-3', 'Records: w-1w-2']))
    expect(shown.some((f) => /^(Address|Status)/.test(f))).toBe(false)
  })

  it('shows the revision, the languages and every manifest of a publish, one of a language not listed included', async () => {
    const extra = { langCode: 'fr', manifestId: 'manifest-fr', version: 7 }
    open('/audit-log?entry=audit-3', {
      beforeRender: (c) => (c.db.auditEntries = c.db.auditEntries.map((e) => (e.id === 'audit-3' ? { ...e, manifests: [...e.manifests, extra] } : e))),
    })
    await rows()
    expect(await facts()).toEqual(expect.arrayContaining(['Revision: 3', 'Languages: ensw']))
    const manifests = (await panel()).getByText('Manifests', { selector: 'dt' }).nextElementSibling as HTMLElement
    expect(within(manifests).getAllByRole('listitem').map((li) => li.textContent)).toEqual([
      'en · version 4 · manifest-en',
      'sw · version 2 · manifest-sw',
      'fr · version 7 · manifest-fr',
    ])
  })

  it('shows why an entry failed, and the revision a rollback put back', async () => {
    open('/audit-log?entry=audit-2', {
      beforeRender: (c) => (c.db.auditEntries = c.db.auditEntries.map((e) => (e.id === 'audit-2' ? { ...e, kind: 'rollback', rollbackOf: 1 } : e))),
    })
    await rows()
    expect(await facts()).toEqual(
      expect.arrayContaining(['Outcome: Failed', 'Reason: Some files are missing from storage. (MISSING_FILES)', 'Put back revision: 1']),
    )
  })

  it('moves focus to the panel when opened with the keyboard, not with the mouse', async () => {
    open()
    await rows()
    const button = screen.getByRole('button', { name: /library_upsert_assets/ })
    await userEvent.click(button)
    expect(button).toHaveFocus()
    const other = screen.getByRole('button', { name: /Revision 3/ })
    other.focus()
    await userEvent.keyboard('{Enter}')
    await waitFor(async () => expect((await panel()).getByRole('heading', { name: 'Publish' })).toHaveFocus())
  })

  it('closes with Close or Escape, and focus goes back to the button of its row', async () => {
    const { router } = open()
    await rows()
    const button = screen.getByRole('button', { name: /library_upsert_assets/ })
    await userEvent.click(button)
    await userEvent.click(await (await panel()).findByRole('button', { name: 'Close' }))
    expect(await (await panel()).findByText('Select an entry to see what changed.')).toBeInTheDocument()
    expect(router.state.location.search).toBe('')
    expect(button).toHaveFocus()
    await userEvent.keyboard('{Enter}')
    await waitFor(async () => expect((await panel()).getByRole('heading', { name: 'Change' })).toHaveFocus())
    await userEvent.keyboard('{Escape}')
    expect(await (await panel()).findByText('Select an entry to see what changed.')).toBeInTheDocument()
    expect(button).toHaveFocus()
    // Nothing is open: Escape does nothing more.
    await userEvent.keyboard('{Escape}')
    expect(router.state.location.search).toBe('')
  })

  it('adds one step to the history when an entry is picked twice', async () => {
    const { router } = open()
    await rows()
    const button = screen.getByRole('button', { name: /library_upsert_assets/ })
    await userEvent.click(button)
    await userEvent.click(button)
    expect(router.state.location.search).toBe('?entry=audit-4')
    await act(() => router.navigate(-1))
    expect(router.state.location.search).toBe('')
  })

  it('leaves focus alone when Back opens a closed entry again', async () => {
    const { router } = open()
    await rows()
    const button = screen.getByRole('button', { name: /library_upsert_assets/ })
    button.focus()
    await userEvent.keyboard('{Enter}')
    await waitFor(async () => expect((await panel()).getByRole('heading', { name: 'Change' })).toHaveFocus())
    await userEvent.click((await panel()).getByRole('button', { name: 'Close' }))
    expect(button).toHaveFocus()
    await act(() => router.navigate(-1))
    expect(await (await panel()).findByRole('heading', { name: 'Change' })).not.toHaveFocus()
    expect(button).toHaveFocus()
  })

  describe('on a narrow screen, where the panel is under the list', () => {
    const scrollIntoView = jest.fn()
    const original = { matchMedia: window.matchMedia, scroll: Object.getOwnPropertyDescriptor(Element.prototype, 'scrollIntoView') }
    beforeEach(() => {
      scrollIntoView.mockClear()
      // Every max-width query matches: the layout below `lg`.
      window.matchMedia = ((query: string) => ({
        matches: query.includes('max-width'),
        media: query,
        onchange: null,
        addListener: () => undefined,
        removeListener: () => undefined,
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
        dispatchEvent: () => false,
      })) as unknown as typeof window.matchMedia
      Object.defineProperty(Element.prototype, 'scrollIntoView', { configurable: true, value: scrollIntoView })
    })
    afterEach(() => {
      window.matchMedia = original.matchMedia
      if (original.scroll) Object.defineProperty(Element.prototype, 'scrollIntoView', original.scroll)
      else Reflect.deleteProperty(Element.prototype, 'scrollIntoView')
    })

    it('brings an entry a person opens into view each time, not one the address opens', async () => {
      open('/audit-log?entry=audit-3')
      await rows()
      expect(await (await panel()).findByRole('heading', { name: 'Publish' })).toBeInTheDocument()
      expect(scrollIntoView).not.toHaveBeenCalled()
      const button = screen.getByRole('button', { name: /library_upsert_assets/ })
      await userEvent.click(button)
      const heading = await (await panel()).findByRole('heading', { name: 'Change' })
      expect(scrollIntoView.mock.contexts).toEqual([heading])
      // Scrolled back up to the list and picked again.
      await userEvent.click(button)
      expect(scrollIntoView).toHaveBeenCalledTimes(2)
    })

    it('does not scroll to an entry that Back opens again after the next page', async () => {
      const { router } = open('/audit-log', { beforeRender: (c) => (c.db.auditEntries = many(51)) })
      await rows()
      await userEvent.click(screen.getByRole('button', { name: 'Change PATCH /api/n/1' }))
      await (await panel()).findByRole('heading', { name: 'Change' })
      await userEvent.click(screen.getByRole('button', { name: 'Next' }))
      await waitFor(async () => expect(await rows()).toHaveLength(1))
      expect(scrollIntoView).toHaveBeenCalledTimes(1)
      await act(() => router.navigate(-1))
      expect(await (await panel()).findByRole('heading', { name: 'Change' })).toBeInTheDocument()
      expect(scrollIntoView).toHaveBeenCalledTimes(1)
    })
  })

  it('says the panel is loading, not that the entry is missing, while the page of the entry loads', async () => {
    const { api, router } = open('/audit-log', { beforeRender: (c) => (c.db.auditEntries = many(51)) })
    await rows()
    const first = await api.auditLog.list({ limit: 50, offset: 0 })
    await userEvent.click(screen.getByRole('button', { name: 'Change PATCH /api/n/1' }))
    await userEvent.click(screen.getByRole('button', { name: 'Next' }))
    await waitFor(async () => expect(await rows()).toHaveLength(1))
    let answer: () => void = () => undefined
    jest.spyOn(api.auditLog, 'list').mockReturnValueOnce(new Promise((resolve) => (answer = () => resolve(first))))
    await act(() => router.navigate(-1))
    expect((await panel()).getByRole('status')).toHaveTextContent('Loading…')
    expect((await panel()).queryByText(/not on this page/)).not.toBeInTheDocument()
    answer()
    expect(await (await panel()).findByRole('heading', { name: 'Change' })).toBeInTheDocument()
  })

  it('says when the entry in the address is not on the page, and lets it go', async () => {
    const { router } = open('/audit-log?entry=gone')
    expect(await (await panel()).findByText('This entry is not on this page of the log.')).toBeInTheDocument()
    await userEvent.click((await panel()).getByRole('button', { name: 'Clear selection' }))
    expect(router.state.location.search).toBe('')
    expect(filterGroup()).toHaveFocus()
  })
})
