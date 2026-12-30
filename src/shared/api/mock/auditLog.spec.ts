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

  it("adds an entry for each change of a person, by the API's rules for their access; a refused one adds none (Git Issue 178)", async () => {
    const { api, controls } = createMockApi({ signedInAs: 'admin' })
    const before = controls.db.auditEntries.length
    const email = 'asha@partner.org'
    const latest = async () => (await api.auditLog.list({ ...all, recordType: 'user' })).items[0]
    const reviewer = (reviewLanguages: string[]) => ({ role: 'asset-reviewer', reviewLanguages })

    await api.users.add({ email, note: '', role: 'asset-reviewer', reviewLanguages: ['en'] })
    const id = controls.db.users.find((u) => u.email === email)?.id
    expect(await latest()).toMatchObject({
      kind: 'change',
      outcome: 'succeeded',
      actor: { userId: '00000000-0000-4000-8000-000000000001', email: 'admin@curiouslearning.org' },
      change: { via: 'session', operation: 'POST /api/users', path: '/api/users', records: [id], status: 201, tokenId: null, access: { before: null, after: reviewer(['en']) } },
    })

    await api.users.update(email, { reviewLanguages: ['en', 'sw'], expectedRole: 'asset-reviewer' })
    expect((await latest())?.change).toMatchObject({
      operation: 'PATCH /api/users/{email}',
      path: '/api/users/{email}',
      records: [id],
      status: 200,
      access: { before: reviewer(['en']), after: reviewer(['en', 'sw']) },
    })
    await api.users.update(email, { reviewLanguages: ['sw', 'en', 'sw'], expectedRole: 'asset-reviewer' })
    expect((await latest())?.change).toMatchObject({ records: [id], access: null })
    await api.users.update(email, { role: 'user', expectedRole: 'asset-reviewer' })
    const staff = { role: 'user', reviewLanguages: [] }
    expect((await latest())?.change?.access).toEqual({ before: reviewer(['sw', 'en', 'sw']), after: staff })

    await api.users.remove(email)
    // Git Issue 200: the read names the person, removed or not; the stored entry does not.
    expect((await latest())?.people).toEqual([{ userId: id, email }])
    expect((await latest())?.change).toMatchObject({ operation: 'DELETE /api/users/{email}', records: [id], status: 204, access: { before: staff, after: null } })
    await api.users.add({ email, note: '', role: 'user' })
    expect((await latest())?.change).toMatchObject({ records: [id], access: { before: null, after: staff } })
    expect(controls.db.auditEntries).toHaveLength(before + 6)

    await expect(api.users.add({ email, note: '', role: 'user' })).rejects.toMatchObject({ status: 409 })
    expect(controls.db.auditEntries).toHaveLength(before + 6)
    expect(JSON.stringify(controls.db.auditEntries)).not.toContain(email)
  })
})
