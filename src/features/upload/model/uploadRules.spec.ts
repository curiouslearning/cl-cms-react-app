import { type ReservedEngine } from '@/shared/api'
import { createMockApi } from '@/shared/api/mock/createMockApi'

import {
  coreLevelEngines,
  coreSelectDisabled,
  coresFor,
  engineFormFor,
  engineUploadLabel,
  engineUploadMeta,
  initializedEngines,
  languagePackEngineLabel,
} from './uploadRules'

const reserved = async (): Promise<ReservedEngine[]> => createMockApi({ signedInAs: 'user' }).api.slugs.engines()
const find = (list: ReservedEngine[], slug: string) => list.find((e) => e.slug === slug)

describe('upload rules', () => {
  it('prefills the engine form from an initialized engine, blanks otherwise', async () => {
    const list = await reserved()
    expect(engineFormFor(find(list, 'word-garden'))).toEqual({
      title: 'Word Garden',
      urlTemplate: 'https://wg.example.org/{book}/?cr_lang={lang}',
      hasCoreLevel: true,
      orientation: 'landscape',
    })
    expect(engineFormFor(find(list, 'number-hop'))).toEqual({ title: '', urlTemplate: '', hasCoreLevel: false, orientation: 'portrait' })
  })

  it('sends no engine metadata when a contributor uploads a version of an initialized engine', async () => {
    const list = await reserved()
    const values = { title: ' T ', urlTemplate: ' u ', hasCoreLevel: false, orientation: 'auto' as const }
    expect(engineUploadMeta(find(list, 'feed-the-monster'), false, values)).toBeNull()
    expect(engineUploadMeta(find(list, 'feed-the-monster'), true, values)).toEqual({ ...values, title: 'T', urlTemplate: 'u' })
    expect(engineUploadMeta(find(list, 'number-hop'), false, values)).toMatchObject({ title: 'T' })
  })

  it('labels engines for each upload form', async () => {
    const list = await reserved()
    const wg = find(list, 'word-garden')
    const hop = find(list, 'number-hop')
    if (!wg || !hop) throw new Error('seed changed')
    expect(engineUploadLabel(wg)).toBe('word-garden — ready')
    expect(engineUploadLabel(hop)).toBe('number-hop — reserved, first upload needed')
    expect(languagePackEngineLabel(wg)).toBe('word-garden — core required')
    expect(languagePackEngineLabel({ ...wg, engine: null })).toBe('word-garden — no core')
  })

  it('filters engines and cores', async () => {
    const list = await reserved()
    expect(initializedEngines(list).map((e) => e.slug)).not.toContain('number-hop')
    expect(coreLevelEngines(list).map((e) => e.slug)).toEqual(['story-reader', 'word-garden'])
    const cores = await createMockApi({ signedInAs: 'user' }).api.slugs.cores()
    expect(coresFor(cores, 'story-reader').map((c) => c.slug)).toEqual(['lost-kite', 'moon-song'])
  })

  it('disables the core selector until a core-level engine is picked', async () => {
    const list = await reserved()
    expect(coreSelectDisabled(list, '')).toBe(true)
    expect(coreSelectDisabled(list, 'feed-the-monster')).toBe(true)
    expect(coreSelectDisabled(list, 'word-garden')).toBe(false)
  })
})
