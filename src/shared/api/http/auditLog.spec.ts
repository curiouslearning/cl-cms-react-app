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

  it("reads a change of a person's access: a side that is null, a role it does not know, and none from an API that does not send it (Git Issue 178)", async () => {
    const [first] = auditEntryListJson.items
    const held = { role: 'auditor', reviewLanguages: ['es'] }
    const { auditLog } = setup({
      ...auditEntryListJson,
      items: [
        { ...first, change: { ...first?.change, access: { before: null, after: held } } },
        { ...first, change: { ...first?.change, access: { before: held, after: null } } },
        { ...first, change: { ...first?.change, access: undefined } },
      ],
    })
    const page = await auditLog.list({ limit: 50, offset: 0 })
    expect(page.items.map((e) => e.change?.access)).toEqual([{ before: null, after: held }, { before: held, after: null }, null])
  })

  const held = { role: 'user', reviewLanguages: [] }
  it.each([
    ['not an object', 'user'],
    ['empty', {}],
    ['without its before', { after: held }],
    ['without its after', { before: held }],
    ['with a side that is text', { before: 'user', after: held }],
    ['without languages', { before: null, after: { role: 'user' } }],
    ['with null for languages', { before: null, after: { role: 'user', reviewLanguages: null } }],
    ['with text for languages', { before: null, after: { role: 'user', reviewLanguages: 'fr' } }],
    ['with a language that is no text', { before: null, after: { role: 'user', reviewLanguages: [1] } }],
    ['with a role that is no text', { before: null, after: { role: 1, reviewLanguages: [] } }],
  ])('reads an access of the wrong shape as none, and still shows the page: %s (Git Issue 178)', async (_shape, access) => {
    const [first, ...others] = auditEntryListJson.items
    const { auditLog } = setup({ ...auditEntryListJson, items: [{ ...first, change: { ...first?.change, access } }, ...others] })
    const page = await auditLog.list({ limit: 50, offset: 0 })
    expect(page.items).toEqual([{ ...first, change: { ...first?.change, access: null } }, ...others])
  })
})
