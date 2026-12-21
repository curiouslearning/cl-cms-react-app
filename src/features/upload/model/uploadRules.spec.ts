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
  requirementsOutcome,
  schemaOutcome,
  requirementVersionsLink,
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

describe('the requirements note after an engine or book upload (CLT-129)', () => {
  it('says nothing when the ZIP has no requirements file, or for a language pack', () => {
    expect(requirementsOutcome({ outcome: 'none' })).toBeNull()
    expect(requirementsOutcome(null)).toBeNull()
  })

  it('names the version a saved or matching file became', () => {
    expect(requirementsOutcome({ outcome: 'saved', revision: 3 })).toEqual({ tone: 'info', text: expect.stringContaining('saved as version 3') })
    expect(requirementsOutcome({ outcome: 'unchanged', revision: 1 })).toEqual({ tone: 'info', text: expect.stringContaining('matches version 1') })
  })

  it('says why a file was not used or not saved', () => {
    expect(requirementsOutcome({ outcome: 'invalid', message: 'rules.0.minCount: Too small' })).toEqual({
      tone: 'error',
      text: expect.stringContaining('not used: rules.0.minCount: Too small'),
    })
    expect(requirementsOutcome({ outcome: 'error', message: 'connection lost' })?.text).toContain('could not be saved: connection lost')
  })

  it('links to the versions of a game or of one of its books', () => {
    expect(requirementVersionsLink('ftm', null)).toBe('/inventory/requirements/ftm/versions')
    expect(requirementVersionsLink('crwp', 'the cat')).toBe('/inventory/requirements/crwp/versions?book=the%20cat')
  })
})

describe('the schema note after an engine upload (Git Issue 119)', () => {
  it('says nothing when the ZIP has no schema file, or for a book or language pack', () => {
    expect(schemaOutcome({ outcome: 'none' }, true)).toBeNull()
    expect(schemaOutcome(null, true)).toBeNull()
  })

  it('says a proposed schema waits for an admin, linking to its app’s builder for admins only', () => {
    const text = "The ZIP's content-schema.json was kept as a proposed schema for its app. It isn't saved until an admin saves it as a version."
    expect(schemaOutcome({ outcome: 'proposed', appId: 'ftm app' }, true)).toEqual({
      tone: 'info',
      text,
      link: { to: '/apps/ftm%20app/schema', label: 'Open the proposal' },
    })
    expect(schemaOutcome({ outcome: 'proposed', appId: 'ftm app' }, false)).toEqual({ tone: 'info', text, link: null })
  })

  it('names the revision a matching file equals, linking to the versions', () => {
    expect(schemaOutcome({ outcome: 'unchanged', appId: 'ftm', revision: 2 }, false)).toEqual({
      tone: 'info',
      text: "The ZIP's content-schema.json matches revision 2 of its app's schema, so nothing was kept.",
      link: { to: '/apps/ftm/schema/versions', label: 'Schema versions' },
    })
  })

  it('says a file for an engine without a schema app was not kept', () => {
    expect(schemaOutcome({ outcome: 'unlinked' }, true)).toEqual({
      tone: 'info',
      text: "The ZIP's content-schema.json was not kept: no schema app is linked to this engine. Link the engine to an app first.",
      link: null,
    })
  })

  it('says why a file was not used or not kept', () => {
    expect(schemaOutcome({ outcome: 'invalid', message: 'content-schema.json: is not JSON' }, true)).toEqual({
      tone: 'error',
      text: "The ZIP's content-schema.json was not used: content-schema.json: is not JSON",
      link: null,
    })
    expect(schemaOutcome({ outcome: 'error', message: 'connection lost' }, true)).toEqual({
      tone: 'error',
      text: "The ZIP's content-schema.json could not be kept: connection lost",
      link: null,
    })
  })
})

