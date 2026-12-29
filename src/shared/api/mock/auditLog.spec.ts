import { createMockApi } from './createMockApi'

const EDITOR = '00000000-0000-4000-8000-000000000003'
const all = { limit: 50, offset: 0 }

describe('the mock audit log (Git Issue 171)', () => {
  it('serves the sample entries newest first, a page at a time, to admins only', async () => {
    const { api, controls } = createMockApi({ signedInAs: 'admin' })
    const page = await api.auditLog.list(all)
    const times = page.items.map((e) => e.at)
    expect(times).toEqual([...times].sort().reverse())
    expect(page.total).toBe(controls.db.auditEntries.length)
    const second = await api.auditLog.list({ limit: 1, offset: 1 })
    expect(second).toEqual({ items: [page.items[1]], total: page.total, limit: 1, offset: 1 })
    controls.signInAs('user')
    await expect(api.auditLog.list(all)).rejects.toMatchObject({ status: 403 })
  })

  it('narrows by person, kind of record and time as the API does: from inclusive, to exclusive', async () => {
    const { api } = createMockApi({ signedInAs: 'admin' })
    const { items } = await api.auditLog.list(all)
    const ids = async (query: object) => (await api.auditLog.list({ ...all, ...query })).items.map((e) => e.id)
    expect(await ids({ actor: EDITOR })).toEqual(items.filter((e) => e.actor.userId === EDITOR).map((e) => e.id))
    expect(await ids({ recordType: 'library' })).toEqual(items.filter((e) => e.recordType === 'library').map((e) => e.id))
    await expect(ids({ recordType: 'cohort' })).rejects.toMatchObject({ status: 400 })
    const [newest, next] = items
    if (!newest || !next) throw new Error('the sample has entries')
    expect(await ids({ from: next.at, to: newest.at })).toEqual([next.id])
  })
})
