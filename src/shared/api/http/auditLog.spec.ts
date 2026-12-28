import { auditEntryListJson } from '@/test/contractFixtures'
import { fakeFetch } from '@/test/fakeFetch'

import { httpAuditLog } from './auditLog'
import { createTransport } from './transport'

const setup = (answer: unknown) => {
  const fake = fakeFetch({ 'GET /api/audit-log': { json: answer } })
  return { fake, auditLog: httpAuditLog(createTransport({ baseUrl: '', fetch: fake.fetch })) }
}

describe('the audit log over HTTP (Git Issue 171)', () => {
  it('reads a page whole and sends the filters it is given', async () => {
    const { fake, auditLog } = setup(auditEntryListJson)
    const page = await auditLog.list({
      limit: 50,
      offset: 100,
      actor: 'u1',
      recordType: 'content-item',
      from: '2026-12-01T00:00:00.000Z',
      to: '2026-12-02T00:00:00.000Z',
    })
    expect(page).toEqual(auditEntryListJson)
    expect(fake.calls[0]?.query).toEqual({
      limit: '50',
      offset: '100',
      actor: 'u1',
      recordType: 'content-item',
      from: '2026-12-01T00:00:00.000Z',
      to: '2026-12-02T00:00:00.000Z',
    })
  })

  it('leaves out the filters that are not set, and keeps a kind of entry or record it does not know', async () => {
    const newer = { ...auditEntryListJson, items: [{ ...auditEntryListJson.items[0], kind: 'archive', recordType: 'group' }] }
    const { fake, auditLog } = setup(newer)
    const page = await auditLog.list({ limit: 50, offset: 0 })
    expect(page.items[0]).toMatchObject({ kind: 'archive', recordType: 'group' })
    expect(fake.calls[0]?.query).toEqual({ limit: '50', offset: '0' })
  })
})
