import * as fx from '@/test/contractFixtures'
import { fakeFetch } from '@/test/fakeFetch'

import { ApiError } from '../errors'
import type { ManifestDraft } from '../types'
import { httpManifests } from './manifests'
import { createClientMemory } from './memory'
import { createTransport } from './transport'

const id = fx.manifestSummaryJson.id
const url = fx.manifestSummaryJson.publicUrl

const setup = (routes: Parameters<typeof fakeFetch>[0]) => {
  const fake = fakeFetch(routes)
  const memory = createClientMemory()
  return { fake, memory, manifests: httpManifests(createTransport({ baseUrl: '', fetch: fake.fetch }), memory) }
}

const draft: ManifestDraft = {
  type: 'other',
  name: 'Pilot',
  langCode: null,
  displayName: 'Pilot',
  displayNameNative: '',
  description: '',
  enabled: false,
  entries: [
    {
      engineSlug: 'wordgarden',
      bookSlug: null,
      langCode: 'sw',
      channel: 'development',
      pinnedVersion: 2,
      title: 'Garden',
      userType: 'child',
      cacheable: false,
    },
  ],
}

describe('HTTP manifests (US2)', () => {
  it('lists summaries from GET /api/manifests and remembers their public URLs', async () => {
    const { manifests } = setup({ 'GET /api/manifests': { json: [fx.manifestSummaryJson] } })
    await expect(manifests.list()).resolves.toEqual([
      expect.objectContaining({ id, name: 'Swahili', brokenEntryCount: 0 }),
    ])
    expect(manifests.publicUrl(id)).toBe(url)
  })

  it('reads one manifest with GET /api/manifests/{id}, split into manifest and resolved', async () => {
    const { manifests } = setup({ [`GET /api/manifests/${id}`]: { json: fx.manifestJson } })
    const detail = await manifests.get(id)
    expect(detail.manifest).toMatchObject({ id, displayNameNative: 'Kiswahili', entries: [fx.manifestEntryJson] })
    expect(detail.resolved[0]).not.toHaveProperty('entry')
    expect(manifests.publicUrl(id)).toBe(url)
  })

  it('passes a 404 on, so the editor can say the manifest does not exist', async () => {
    const { manifests } = setup({
      'GET /api/manifests/nope': { status: 404, json: fx.errorJson('NOT_FOUND', 'Manifest not found') },
    })
    await expect(manifests.get('nope')).rejects.toEqual(new ApiError('Manifest not found', 404))
  })

  it('creates with POST /api/manifests, sending the whole draft and reading the resolutions from the answer', async () => {
    const { fake, manifests } = setup({ 'POST /api/manifests': { status: 201, json: fx.manifestJson } })
    await expect(manifests.create(draft)).resolves.toMatchObject({ manifest: { id }, resolved: [expect.anything()] })
    expect(fake.only()).toMatchObject({ method: 'POST', path: '/api/manifests', body: draft })
  })

  it('updates with PATCH /api/manifests/{id}, sending the whole draft (langCode null included)', async () => {
    const { fake, manifests } = setup({ [`PATCH /api/manifests/${id}`]: { json: fx.manifestJson } })
    await manifests.update(id, draft)
    expect(fake.only()).toMatchObject({ method: 'PATCH', body: { ...draft, langCode: null } })
  })

  it('deletes with DELETE /api/manifests/{id}, passing a 409 on for the protected manifest', async () => {
    const { manifests } = setup({
      [`GET /api/manifests/${id}`]: { json: fx.manifestJson },
      [`DELETE /api/manifests/${id}`]: { status: 204 },
      'DELETE /api/manifests/all-dev': {
        status: 409,
        json: fx.errorJson('CONFLICT', 'The all-development manifest is protected'),
      },
    })
    await manifests.get(id)
    await manifests.remove(id)
    expect(manifests.publicUrl(id)).toBe('')
    await expect(manifests.remove('all-dev')).rejects.toEqual(
      new ApiError('The all-development manifest is protected', 409),
    )
  })

  it('validates unsaved entries with POST /api/manifests/validation', async () => {
    const { fake, manifests } = setup({
      'POST /api/manifests/validation': { json: { resolved: [fx.resolvedEntryJson], brokenCount: 0, devCount: 0 } },
    })
    await expect(manifests.validate(draft.entries)).resolves.toEqual([
      expect.objectContaining({ valid: true, title: 'Word Garden' }),
    ])
    expect(fake.only().body).toEqual({ entries: draft.entries })
  })

  it('falls back to the contract formula for an unseen manifest, once the PUBLIC base URL is known', () => {
    const { manifests, memory } = setup({})
    expect(manifests.publicUrl('m1')).toBe('')
    memory.publicBaseUrl = 'https://public.example.org'
    expect(manifests.publicUrl('m1')).toBe('https://public.example.org/static/manifests/m1.json')
  })
})
