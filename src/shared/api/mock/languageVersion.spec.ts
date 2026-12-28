import type { CmsApi } from '../CmsApi'
import type { Definition } from '../types'
import { contentVersionFailureOf } from '../schemaErrors'
import { createMockApi, type MockControls } from './createMockApi'
import { APP_SEED_IDS, seedIds, seedWithoutFtmDrafts } from './seed'
import { PREVIEW_SEED_IDS } from './seedApps'

const FTM = APP_SEED_IDS.ftm
const STARTER = APP_SEED_IDS.ftmEnglishStarter
const T = '2026-12-22T10:00:00.000Z'

/** Revision 2: a title, a letter and a sound, so a language version has two references to fill. */
const v3: Definition = {
  format: 'cms-definition/1',
  schemaVersion: '3.0.0',
  root: {
    type: 'object',
    fields: [
      { key: 'title', required: true, node: { type: 'string', minLength: 1 } },
      { key: 'stone', required: false, node: { type: 'reference', to: ['grapheme'] } },
      { key: 'audio', required: false, node: { type: 'reference', to: ['sound'] } },
    ],
  },
  definitions: {},
}
const doc = { title: 'Levels', stone: { type: 'grapheme', id: seedIds.grapheme('c') }, audio: { type: 'sound', id: seedIds.sound('c') } }
const caught = (promise: Promise<unknown>) => promise.then(() => null, (error: unknown) => error)
/** The drafts a language version wrote (the seed has others, Git Issue 120's). */
const generated = (controls: MockControls) => controls.db.contentDrafts.filter((d) => d.source === 'generated')
const id = (n: number) => `a5500000-0000-4000-8000-${String(900 + n).padStart(12, '0')}`

/** The letter `c` of `sw`, with its phoneme (the English one's label) and their sound, when `withSound`. */
function swahiliC(controls: MockControls, withSound = true) {
  const phoneme = controls.db.phonemes.find((p) => p.id === seedIds.phoneme('c'))
  controls.db.graphemes.push({ id: id(1), languageCode: 'sw', text: 'c', notes: '', image: null, createdAt: T, updatedAt: T })
  controls.db.phonemes.push({ id: id(2), languageCode: 'sw', label: phoneme?.label ?? 'k', ipa: phoneme?.ipa ?? null, createdAt: T, updatedAt: T })
  if (withSound) controls.db.sounds.push({ id: id(3), graphemeId: id(1), phonemeId: id(2), audio: null, sortOrder: 0, createdAt: T, updatedAt: T })
}

async function setup(): Promise<{ api: CmsApi; controls: MockControls }> {
  const mock = createMockApi({ signedInAs: 'admin', seed: seedWithoutFtmDrafts() })
  await mock.api.schemas.save(FTM, { definition: v3, baseRevision: 1 })
  await mock.api.appContents.update(FTM, STARTER, { data: doc, schemaRevision: 2 })
  return mock
}

describe('mock language versions (Git Issue 55)', () => {
  it('lists what the target library lacks, counted per type, and stores nothing', async () => {
    const { api, controls } = await setup()
    swahiliC(controls, false)
    const result = await api.appContents.createLanguageVersion(FTM, STARTER, { langCode: 'sw', schemaRevision: 2 })
    expect(result).toMatchObject({ sourceContentId: STARTER, langCode: 'sw', name: 'English – starter levels', schemaRevision: 2, schemaVersion: '3.0.0', references: 2, filled: 1, ready: false, dryRun: false, content: null })
    expect(result.missing).toEqual([{ path: '/audio', type: 'sound', sourceId: seedIds.sound('c'), label: expect.stringMatching(/^c \//) }])
    expect(result.missingByType).toEqual({ grapheme: 0, word: 0, sound: 1, syllable: 0, sentence: 0 })
    expect(generated(controls)).toHaveLength(0)
  })

  it('fills each reference with the same-key item, the sound by its letter and phoneme; a dry run stores nothing', async () => {
    const { api, controls } = await setup()
    swahiliC(controls)
    const dry = await api.appContents.createLanguageVersion(FTM, STARTER, { langCode: 'sw', schemaRevision: 2, dryRun: true })
    expect(dry).toMatchObject({ filled: 2, missing: [], ready: true, dryRun: true, content: null })
    expect(generated(controls)).toHaveLength(0)
    const created = await api.appContents.createLanguageVersion(FTM, STARTER, { langCode: 'sw', schemaRevision: 2, name: 'Swahili – starter levels' })
    expect(created.content).toMatchObject({ name: 'Swahili – starter levels', langCode: 'sw', proposed: true, version: { source: 'generated', draftStatus: 'pending', live: false, served: false } })
    expect(created.content?.data).toEqual({ title: 'Levels', stone: { type: 'grapheme', id: id(1) }, audio: { type: 'sound', id: id(3) } })
    const proposedId = created.content?.id ?? ''
    await expect(api.appContents.get(FTM, proposedId, { schemaRevision: 2, draft: true })).resolves.toMatchObject({ version: { source: 'generated' } })
    // Again: the same proposed document, its earlier draft superseded.
    const again = await api.appContents.createLanguageVersion(FTM, STARTER, { langCode: 'sw', schemaRevision: 2, name: 'Swahili – starter levels' })
    expect(again.content?.id).toBe(proposedId)
    expect(generated(controls).map((d) => d.status)).toEqual(['superseded', 'pending'])
  })

  it('lists every pairing with both texts, and a slug two target items share needs a choice, nothing stored (review)', async () => {
    const { api, controls } = await setup()
    swahiliC(controls)
    const dry = await api.appContents.createLanguageVersion(FTM, STARTER, { langCode: 'sw', schemaRevision: 2, dryRun: true })
    expect(dry.matched).toEqual([
      { path: '/stone', type: 'grapheme', sourceId: seedIds.grapheme('c'), targetId: id(1), label: 'c', targetLabel: 'c', chosen: false },
      { path: '/audio', type: 'sound', sourceId: seedIds.sound('c'), targetId: id(3), label: expect.stringMatching(/^c \/[^/]+\/$/), targetLabel: expect.stringMatching(/^c \/[^/]+\/$/), chosen: false },
    ])
    expect(dry.needsChoice).toEqual([])
    // A second Swahili "c" (key sw.grapheme.c-2): the letter and its sound could be either.
    controls.db.graphemes.push({ id: id(4), languageCode: 'sw', text: 'c', notes: '', image: null, createdAt: T, updatedAt: T })
    const result = await api.appContents.createLanguageVersion(FTM, STARTER, { langCode: 'sw', schemaRevision: 2 })
    expect(result).toMatchObject({ references: 2, filled: 0, matched: [], missing: [], ready: false, content: null })
    expect(result.needsChoice).toEqual([
      { path: '/stone', type: 'grapheme', sourceId: seedIds.grapheme('c'), label: 'c', candidates: [{ id: id(1), label: 'c' }, { id: id(4), label: 'c' }] },
      { path: '/audio', type: 'sound', sourceId: seedIds.sound('c'), label: expect.stringMatching(/^c \//), candidates: [{ id: id(3), label: expect.stringMatching(/^c \//) }] },
    ])
    expect(generated(controls)).toHaveLength(0)
  })

  it('takes a choice before the match, marked chosen with both texts, and refuses a wrong one with the document (Git Issue 170)', async () => {
    const { api, controls } = await setup()
    swahiliC(controls)
    controls.db.graphemes.push({ id: id(4), languageCode: 'sw', text: 'C', notes: '', image: null, createdAt: T, updatedAt: T })
    const letter = { type: 'grapheme' as const, sourceId: seedIds.grapheme('c'), targetId: id(4) }
    const sound = { type: 'sound' as const, sourceId: seedIds.sound('c'), targetId: id(3) }
    // One of the two references chosen: the other still needs a choice, and nothing is stored.
    const half = await api.appContents.createLanguageVersion(FTM, STARTER, { langCode: 'sw', schemaRevision: 2, choices: [letter] })
    expect(half).toMatchObject({ filled: 1, ready: false, content: null, needsChoice: [{ path: '/audio' }] })
    const created = await api.appContents.createLanguageVersion(FTM, STARTER, { langCode: 'sw', schemaRevision: 2, choices: [letter, sound, { ...letter, sourceId: id(9) }] })
    expect(created.matched).toEqual([
      { path: '/stone', type: 'grapheme', sourceId: letter.sourceId, targetId: id(4), label: 'c', targetLabel: 'C', chosen: true },
      { path: '/audio', type: 'sound', sourceId: sound.sourceId, targetId: id(3), label: expect.stringMatching(/^c \/[^/]+\/$/), targetLabel: expect.stringMatching(/^c \/[^/]+\/$/), chosen: true },
    ])
    expect(created.content?.data).toEqual({ title: 'Levels', stone: { type: 'grapheme', id: id(4) }, audio: { type: 'sound', id: id(3) } })
    // The English letter is not Swahili's.
    const wrong = { ...letter, targetId: letter.sourceId }
    await expect(api.appContents.createLanguageVersion(FTM, STARTER, { langCode: 'sw', schemaRevision: 2, dryRun: true, choices: [wrong, sound] })).rejects.toMatchObject({ status: 422, code: 'CONTENT_INVALID' })
  })

  it('names the target’s draft waiting for review on a check, and the one a create replaced (review)', async () => {
    const { api, controls } = await setup()
    swahiliC(controls)
    const first = await api.appContents.createLanguageVersion(FTM, STARTER, { langCode: 'sw', schemaRevision: 2 })
    expect(first).toMatchObject({ pendingDraft: null, supersededDraftId: null })
    const waiting = first.content?.version
    const check = await api.appContents.createLanguageVersion(FTM, STARTER, { langCode: 'sw', schemaRevision: 2, dryRun: true })
    expect(check).toMatchObject({ pendingDraft: { id: waiting?.id, createdBy: waiting?.createdBy, createdAt: waiting?.createdAt, source: 'generated' }, supersededDraftId: null })
    const again = await api.appContents.createLanguageVersion(FTM, STARTER, { langCode: 'sw', schemaRevision: 2 })
    expect(again.supersededDraftId).toBe(waiting?.id)
  })

  it('labels a sound with one pair of slashes, takes its phoneme from the source language only, and never matches a deleted item (review)', async () => {
    const { api, controls } = await setup()
    swahiliC(controls)
    const english = controls.db.phonemes.find((p) => p.id === seedIds.phoneme('c'))
    if (english) english.label = '//k//'
    controls.db.graphemes = controls.db.graphemes.filter((g) => g.id !== id(1))
    const gone = await api.appContents.createLanguageVersion(FTM, STARTER, { langCode: 'sw', schemaRevision: 2 })
    expect(gone.missing.map((m) => [m.path, m.label])).toEqual([
      ['/stone', 'c'],
      ['/audio', 'c /k/'],
    ])
    // A sound whose phoneme is another language's is not the source language's sound: missing, with no text.
    controls.db.sounds = controls.db.sounds.map((s) => (s.id === seedIds.sound('c') ? { ...s, phonemeId: id(2) } : s))
    const other = await api.appContents.createLanguageVersion(FTM, STARTER, { langCode: 'sw', schemaRevision: 2 })
    expect(other.missing.find((m) => m.path === '/audio')?.label).toBeNull()
  })

  it('puts the draft on the target language’s document of that name, based on its live version', async () => {
    const { api, controls } = await setup()
    swahiliC(controls)
    const swahili = await api.appContents.create(FTM, { name: 'English – starter levels', langCode: 'sw', data: { title: 'Mwanzo' }, schemaRevision: 2 })
    const created = await api.appContents.createLanguageVersion(FTM, STARTER, { langCode: 'sw', schemaRevision: 2 })
    expect(created.content).toMatchObject({ id: swahili.id, proposed: false, version: { source: 'generated', draftStatus: 'pending', basedOnVersionId: swahili.version?.id } })
    await expect(api.appContents.get(FTM, swahili.id, { schemaRevision: 2 })).resolves.toMatchObject({ data: { title: 'Mwanzo' } })
  })

  it('refuses the same or an unknown language, a proposed source, and a source without a live version', async () => {
    const { api, controls } = await setup()
    await expect(api.appContents.createLanguageVersion(FTM, STARTER, { langCode: 'en', schemaRevision: 2 })).rejects.toMatchObject({ status: 400 })
    await expect(api.appContents.createLanguageVersion(FTM, STARTER, { langCode: 'xx', schemaRevision: 2 })).rejects.toMatchObject({ status: 400 })
    await expect(api.appContents.createLanguageVersion(PREVIEW_SEED_IDS.app, PREVIEW_SEED_IDS.proposed, { langCode: 'sw' })).rejects.toMatchObject({ status: 404 })
    controls.db.contentVersions = controls.db.contentVersions.filter((v) => !(v.contentId === STARTER && v.schemaRevision === 2))
    expect(contentVersionFailureOf(await caught(api.appContents.createLanguageVersion(FTM, STARTER, { langCode: 'sw', schemaRevision: 2 })))).toEqual({ kind: 'content-version-missing', schemaRevision: 2 })
  })

  it('is for editors only', async () => {
    const { api, controls } = await setup()
    controls.signInAs('contributor')
    await expect(api.appContents.createLanguageVersion(FTM, STARTER, { langCode: 'sw', schemaRevision: 2 })).rejects.toMatchObject({ status: 403 })
  })
})
