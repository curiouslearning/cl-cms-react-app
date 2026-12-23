import { errorJson, gameManifestJson, gameManifestSummaryJson } from '@/test/contractFixtures'
import { fakeFetch } from '@/test/fakeFetch'

import { ApiError } from '../errors'
import { httpGameManifests } from './gameManifests'
import { createTransport } from './transport'

const setup = (routes: Parameters<typeof fakeFetch>[0]) => {
  const fake = fakeFetch(routes)
  return { fake, manifests: httpGameManifests(createTransport({ baseUrl: '', fetch: fake.fetch })) }
}

const ID = gameManifestJson.id
const ONE = `/api/game-manifests/${ID}`

describe('HTTP manifests (Git Issue 123)', () => {
  it('lists the manifests from GET /api/game-manifests, field for field', async () => {
    const { manifests } = setup({ 'GET /api/game-manifests': { json: { items: [gameManifestSummaryJson] } } })
    await expect(manifests.list()).resolves.toEqual([gameManifestSummaryJson])
  })

  it('reads a manifest with its checks: parts, a gone pin, an unready pack, the icon as a flag, and the games to add', async () => {
    const { manifests, fake } = setup({ [`GET ${ONE}`]: { json: gameManifestJson } })
    const manifest = await manifests.get(ID)
    expect(fake.only().query).toEqual({ include: 'checks' })
    expect(manifest.version).toBe(3)
    expect(manifest.entries.map((e) => [e.appKey, e.hasIcon, e.visible, e.check?.status])).toEqual([
      ['wg', true, true, 'complete'],
      ['fox:the-fox', false, false, 'blocking'],
    ])
    expect(manifest.entries[0]?.parts[0]).toEqual({ kind: 'engine', pinned: { id: 'item-e1', version: 1, ready: true }, newest: { id: 'item-e2', version: 2 }, newerAvailable: true })
    expect(manifest.entries[1]?.parts.map((p) => p.pinned?.ready ?? null)).toEqual([true, null, false])
    expect(manifest.available).toEqual(gameManifestJson.available)
  })

  it('reads an entry with no check as null and keeps an unknown problem code', async () => {
    const [first] = gameManifestJson.entries
    if (!first) throw new Error('the fixture has games')
    const { check: _check, ...noCheck } = { ...first, problems: [{ code: 'future-thing' }] }
    const { manifests } = setup({ [`GET ${ONE}`]: { json: { ...gameManifestJson, entries: [noCheck] } } })
    const [entry] = (await manifests.get(ID)).entries
    expect(entry?.check).toBeNull()
    expect(entry?.problems).toEqual([{ code: 'other', unknownCode: 'future-thing' }])
  })

  it("reads a gone pin's problem with its part and version id (the contract's description; its schema lists only the code)", async () => {
    const [, fox] = gameManifestJson.entries
    if (!fox) throw new Error('the fixture has two games')
    const json = { ...gameManifestJson, entries: [{ ...fox, problems: [{ code: 'pinned-version-missing', kind: 'core', itemId: 'item-c1' }, { code: 'pinned-version-missing' }] }] }
    const { manifests } = setup({ [`GET ${ONE}`]: { json } })
    expect((await manifests.get(ID)).entries[0]?.problems).toEqual([
      { code: 'pinned-version-missing', kind: 'core', itemId: 'item-c1' },
      { code: 'other', unknownCode: 'pinned-version-missing' },
    ])
  })

  it("reads each manifest's state (Git Issue 122) and refuses a state the contract doesn't name", async () => {
    const { manifests } = setup({
      'GET /api/game-manifests': { json: { items: [{ ...gameManifestSummaryJson, state: 'qa' }, { ...gameManifestSummaryJson, state: 'development' }] } },
      [`GET ${ONE}`]: { json: { ...gameManifestJson, state: 'staging' } },
    })
    expect((await manifests.list()).map((m) => m.state)).toEqual(['qa', 'development'])
    await expect(manifests.get(ID)).rejects.toThrow()
  })

  it('reads a manifest an API from before manifest states sends with no state as in Production (Git Issue 124)', async () => {
    const { state: _state, ...withoutState } = gameManifestSummaryJson
    const { manifests } = setup({ 'GET /api/game-manifests': { json: { items: [withoutState] } } })
    expect((await manifests.list()).map((m) => m.state)).toEqual(['production'])
  })

  it('rejects a malformed answer', async () => {
    const { manifests } = setup({ [`GET ${ONE}`]: { json: { ...gameManifestJson, purpose: 'qa' } } })
    await expect(manifests.get(ID)).rejects.toThrow()
  })

  it('adds a game with POST …/entries and the shown version', async () => {
    const { manifests, fake } = setup({ [`POST ${ONE}/entries`]: { status: 201, json: gameManifestJson } })
    await expect(manifests.addEntry(ID, 'counting', 3)).resolves.toMatchObject({ id: ID })
    expect(fake.only().body).toEqual({ appKey: 'counting', expectedVersion: 3 })
  })

  it('removes a game with DELETE …/entries/<key>?expectedVersion=', async () => {
    const { manifests, fake } = setup({ [`DELETE ${ONE}/entries/fox%3Athe-fox`]: { json: gameManifestJson } })
    await manifests.removeEntry(ID, 'fox:the-fox', 3)
    expect(fake.only().query).toEqual({ expectedVersion: '3' })
  })

  it('moves a pin with PUT …/pins/<kind>', async () => {
    const { manifests, fake } = setup({ [`PUT ${ONE}/entries/wg/pins/engine`]: { json: gameManifestJson } })
    await manifests.pin(ID, 'wg', 'engine', 'item-e2', 3)
    expect(fake.only().body).toEqual({ itemId: 'item-e2', expectedVersion: 3 })
  })

  it('passes a refusal on with its code and details', async () => {
    const { manifests } = setup({
      [`PUT ${ONE}/entries/wg/pins/engine`]: { status: 409, json: errorJson('MANIFEST_CHANGED', 'The manifest changed.', { version: 4 }) },
    })
    const error: unknown = await manifests.pin(ID, 'wg', 'engine', 'item-e2', 3).catch((e: unknown) => e)
    expect(error).toBeInstanceOf(ApiError)
    expect(error).toMatchObject({ status: 409, code: 'MANIFEST_CHANGED', details: { version: 4 } })
  })
  describe('promote and move back (Git Issue 122)', () => {
    it('promotes with POST …/promotion and the shown version, and answers the manifest', async () => {
      const { manifests, fake } = setup({ [`POST ${ONE}/promotion`]: { json: { ...gameManifestJson, state: 'qa' } } })
      await expect(manifests.promote(ID, 3)).resolves.toMatchObject({ state: 'qa', version: 3 })
      expect(fake.only().body).toEqual({ expectedVersion: 3 })
    })

    it('moves back with POST …/demotion and the shown version', async () => {
      const { manifests, fake } = setup({ [`POST ${ONE}/demotion`]: { json: { ...gameManifestJson, state: 'development' } } })
      await expect(manifests.demote(ID, 3)).resolves.toMatchObject({ state: 'development' })
      expect(fake.only().body).toEqual({ expectedVersion: 3 })
    })

    it("passes the cross-check refusal on with its games", async () => {
      const games = [{ appKey: 'wg', status: 'blocking', message: null }]
      const { manifests } = setup({ [`POST ${ONE}/promotion`]: { status: 409, json: errorJson('CROSS_CHECK_FAILED', '1 game(s) fail.', { games }) } })
      await expect(manifests.promote(ID, 3)).rejects.toMatchObject({ status: 409, code: 'CROSS_CHECK_FAILED', details: { games } })
    })
  })

  describe('the writes of Git Issue 116', () => {
    it('creates a manifest with POST /api/game-manifests and answers it', async () => {
      const { manifests, fake } = setup({ 'POST /api/game-manifests': { status: 201, json: { ...gameManifestJson, purpose: 'study' } } })
      await expect(manifests.create({ purpose: 'study', langCode: 'sw', name: 'Swahili study', description: 'Grade 1' })).resolves.toMatchObject({ purpose: 'study' })
      expect(fake.only().body).toEqual({ purpose: 'study', langCode: 'sw', name: 'Swahili study', description: 'Grade 1' })
    })

    it('renames and describes with PATCH and the shown version', async () => {
      const { manifests, fake } = setup({ [`PATCH ${ONE}`]: { json: gameManifestJson } })
      await manifests.update(ID, { name: 'New', description: '' }, 3)
      expect(fake.only().body).toEqual({ name: 'New', description: '', expectedVersion: 3 })
    })

    it('deletes with DELETE ?expectedVersion= and a 204', async () => {
      const { manifests, fake } = setup({ [`DELETE ${ONE}`]: { status: 204 } })
      await expect(manifests.remove(ID, 3)).resolves.toBeUndefined()
      expect(fake.only().query).toEqual({ expectedVersion: '3' })
    })

    it('switches a game and sets its title with PATCH …/entries/<key>', async () => {
      const { manifests, fake } = setup({ [`PATCH ${ONE}/entries/fox%3Athe-fox`]: { json: gameManifestJson } })
      await manifests.changeEntry(ID, 'fox:the-fox', { enabled: true, title: null }, 3)
      expect(fake.only().body).toEqual({ enabled: true, title: null, expectedVersion: 3 })
    })

    it('orders the games with PUT …/order', async () => {
      const { manifests, fake } = setup({ [`PUT ${ONE}/order`]: { json: gameManifestJson } })
      await manifests.order(ID, ['fox:the-fox', 'wg'], 3)
      expect(fake.only().body).toEqual({ appKeys: ['fox:the-fox', 'wg'], expectedVersion: 3 })
    })
  })
})
