import { screen, waitFor, within } from '@testing-library/react'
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
