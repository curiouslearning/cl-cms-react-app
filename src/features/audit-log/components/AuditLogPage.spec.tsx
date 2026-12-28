import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { renderApp, type RenderAppOptions } from '@/app/test/renderApp'
import type { AuditEntry } from '@/shared/api'

const open = (url = '/audit-log', options: RenderAppOptions = {}) => renderApp({ url, signedInAs: 'admin', ...options })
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
    change: { via: 'session', operation: `PATCH /api/n/${String(i + 1)}`, path: null, records: [], status: 200, tokenId: null },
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

  it('says when the page in the address is past the last, with a way back', async () => {
    open('/audit-log?page=9')
    expect(await screen.findByText('There is no page 9')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'First page' }))
    expect(await rows()).toHaveLength(6)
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
    const { router } = open('/audit-log?person=gone&record=group')
    expect(await screen.findByText('No entries match these filters')).toBeInTheDocument()
    // A person no longer listed and a kind this version does not know stay chosen, by the names in the address.
    expect(screen.getByRole('combobox', { name: 'Person' })).toHaveDisplayValue('gone')
    expect(screen.getByRole('combobox', { name: 'Kind of record' })).toHaveDisplayValue('group')
    await userEvent.click(screen.getByRole('button', { name: 'Clear filters' }))
    expect(await rows()).toHaveLength(6)
    expect(router.state.location.search).toBe('')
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
