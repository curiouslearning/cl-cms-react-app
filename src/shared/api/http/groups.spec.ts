import { errorJson, groupJson } from '@/test/contractFixtures'
import { fakeFetch } from '@/test/fakeFetch'

import { httpGroups } from './groups'
import { createTransport } from './transport'

const setup = (routes: Parameters<typeof fakeFetch>[0]) => {
  const fake = fakeFetch(routes)
  return { fake, groups: httpGroups(createTransport({ baseUrl: '', fetch: fake.fetch })) }
}

const ID = groupJson.id
const ONE = `/api/groups/${ID}`
const PILOT = `${ONE}/manifests/m1`

describe('HTTP groups (Git Issue 65)', () => {
  it('lists every group and reads one, field for field', async () => {
    const { groups } = setup({ 'GET /api/groups': { json: { items: [groupJson] } }, [`GET ${ONE}`]: { json: groupJson } })
    await expect(groups.list()).resolves.toEqual([groupJson])
    await expect(groups.get(ID)).resolves.toEqual(groupJson)
  })

  it('refuses a status, a purpose or a state the contract does not name', async () => {
    const [given] = groupJson.manifests
    for (const json of [
      { ...groupJson, status: 'paused' },
      { ...groupJson, manifests: [{ ...given, purpose: 'trial' }] },
      { ...groupJson, manifests: [{ ...given, state: 'staging' }] },
    ]) {
      const { groups } = setup({ [`GET ${ONE}`]: { json } })
      await expect(groups.get(ID)).rejects.toThrow()
    }
  })

  it('creates a group, and changes one with the version shown', async () => {
    const created = setup({ 'POST /api/groups': { status: 201, json: groupJson } })
    await created.groups.create({ code: 'pilot-north', name: 'Pilot' })
    expect(created.fake.only().body).toEqual({ code: 'pilot-north', name: 'Pilot' })
    const changed = setup({ [`PATCH ${ONE}`]: { json: groupJson } })
    await changed.groups.update(ID, { status: 'closed' }, 2)
    expect(changed.fake.only().body).toEqual({ status: 'closed', expectedVersion: 2 })
  })

  it('gives a manifest and takes it away with the version shown', async () => {
    const given = setup({ [`PUT ${PILOT}`]: { json: groupJson } })
    await given.groups.give(ID, 'm1', 2)
    expect(given.fake.only().body).toEqual({ expectedVersion: 2 })
    const taken = setup({ [`DELETE ${PILOT}`]: { json: groupJson } })
    await expect(taken.groups.take(ID, 'm1', 3)).resolves.toEqual(groupJson)
    expect(taken.fake.only().query).toEqual({ expectedVersion: '3' })
  })

  it("keeps a refusal's code", async () => {
    const { groups } = setup({ 'POST /api/groups': { status: 409, json: errorJson('GROUP_CODE_TAKEN', 'Taken') } })
    await expect(groups.create({ code: 'pilot-north', name: 'Pilot' })).rejects.toMatchObject({ status: 409, code: 'GROUP_CODE_TAKEN' })
  })
})
