import { referencedCountOf } from '../schemaErrors'
import { createMockApi } from './createMockApi'
import { seedIds } from './seed'
import { PREVIEW_SEED_IDS } from './seedApps'

const C = seedIds.grapheme('c')
const C_SOUND = seedIds.sound('c')
const caught = (promise: Promise<unknown>) => promise.then(() => null, (error: unknown) => error)

describe('mock usages and delete guards (spec 013, contract v5 §8.5)', () => {
  it('lists each live content version using a grapheme or its sounds, inactive versions included, by app, content and revision', async () => {
    const { api } = createMockApi({ signedInAs: 'user' })
    const usages = await api.graphemes.usages(C)
    expect(usages.map((u) => [u.contentName, u.schemaRevision, u.schemaVersion, u.active])).toEqual([
      ['English – outdated letters', 2, '3.0.0', false],
      ['English – ready for 3.0.0', 2, '3.0.0', false],
    ])
    const [first] = usages
    expect(first?.appName).toBe('FTM references preview')
    expect(first?.references.some((r) => r.type === 'sound' && r.id === C_SOUND)).toBe(true)
    expect(first?.references.some((r) => r.type === 'grapheme' && r.id === C)).toBe(true)
    const paths = first?.references.map((r) => r.path) ?? []
    expect([...paths].sort()).toEqual(paths)
  })

  it('lists a sound’s usages (the sound or its grapheme) and a word’s (none in the seed)', async () => {
    const { api } = createMockApi({ signedInAs: 'user' })
    expect((await api.graphemes.soundUsages(C, C_SOUND)).map((u) => u.contentId).sort()).toEqual([PREVIEW_SEED_IDS.outdated, PREVIEW_SEED_IDS.moved].sort())
    await expect(api.words.usages(seedIds.word('cat'))).resolves.toEqual([])
    await expect(api.graphemes.usages('10000000-0000-4000-8000-000000000999')).rejects.toMatchObject({ status: 404 })
  })

  it('refuses deleting a referenced grapheme or sound with 409 REFERENCED and the content count', async () => {
    const { api } = createMockApi({ signedInAs: 'user' })
    const grapheme = await caught(api.graphemes.remove(C))
    // The API's wording for every kind (its ReferencedError): "This <kind> is used by N content(s); see its usages".
    expect(grapheme).toMatchObject({ status: 409, code: 'REFERENCED', message: 'This grapheme is used by 2 contents; see its usages' })
    expect(referencedCountOf(grapheme)).toBe(2)
    const sound = await caught(api.graphemes.removeSound(C, C_SOUND))
    expect(sound).toMatchObject({ message: 'This sound is used by 2 contents; see its usages' })
    expect(referencedCountOf(sound)).toBe(2)
  })

  it('refuses deleting a word a content references', async () => {
    const { api } = createMockApi({ signedInAs: 'admin' })
    const cat = seedIds.word('cat')
    await expect(api.words.usages(cat)).resolves.toEqual([])
    const shown = await api.appContents.get(PREVIEW_SEED_IDS.app, PREVIEW_SEED_IDS.moved, { schemaRevision: 2 })
    // The first prompt shows the whole word instead of its letter.
    const data = structuredClone(shown.data) as { Levels: { Puzzles: { prompt: { PromptText: unknown } }[] }[] } // the seeded FTM 3.0.0 document
    const prompt = data.Levels[0]?.Puzzles[0]?.prompt
    if (prompt) prompt.PromptText = { type: 'word', id: cat }
    await api.appContents.update(PREVIEW_SEED_IDS.app, PREVIEW_SEED_IDS.moved, { data, schemaRevision: 2 })
    expect((await api.words.usages(cat)).map((u) => [u.contentId, u.references])).toEqual([
      [PREVIEW_SEED_IDS.moved, [{ path: '/Levels/0/Puzzles/0/prompt/PromptText', type: 'word', id: cat }]],
    ])
    const refused = await caught(api.words.remove(cat))
    expect(refused).toMatchObject({ status: 409, code: 'REFERENCED', message: 'This word is used by 1 content; see its usages' })
    expect(referencedCountOf(refused)).toBe(1)
  })

  it('lists a syllable’s and a sentence’s usages and refuses their delete while a content references them (Git Issue 114)', async () => {
    const { api } = createMockApi({ signedInAs: 'admin' })
    const [syllable] = await api.syllables.list('en')
    const [sentence] = await api.sentences.list('en')
    if (!syllable || !sentence) throw new Error('no seed')
    const definition = {
      format: 'cms-definition/1',
      schemaVersion: '1.0.0',
      root: {
        type: 'object',
        fields: [
          { key: 'Beat', required: true, node: { type: 'reference', to: ['syllable'] } },
          { key: 'Line', required: true, node: { type: 'reference', to: ['syllable', 'sentence'] } },
        ],
      },
      definitions: {},
    } as const
    const app = await api.apps.create({ name: 'Phrases game', url: 'https://games.example.org/phrases/', definition })
    const content = await api.appContents.create(app.id, {
      name: 'English phrases',
      langCode: 'en',
      data: { Beat: { type: 'syllable', id: syllable.id }, Line: { type: 'sentence', id: sentence.id } },
    })
    expect((await api.syllables.usages(syllable.id)).map((u) => [u.contentId, u.references])).toEqual([
      [content.id, [{ path: '/Beat', type: 'syllable', id: syllable.id }]],
    ])
    expect((await api.sentences.usages(sentence.id)).map((u) => [u.appName, u.references])).toEqual([
      ['Phrases game', [{ path: '/Line', type: 'sentence', id: sentence.id }]],
    ])
    expect((await api.library.asset(sentence.id)).usedBy.map((u) => u.appName)).toEqual(['Phrases game'])
    expect((await api.library.usages(syllable.id)).map((u) => u.contentId)).toEqual([content.id])
    const refused = await caught(api.syllables.remove(syllable.id))
    expect(refused).toMatchObject({ status: 409, code: 'REFERENCED', message: 'This syllable is used by 1 content; see its usages' })
    const sentenceRefused = await caught(api.sentences.remove(sentence.id))
    expect(sentenceRefused).toMatchObject({ message: 'This sentence is used by 1 content; see its usages' })
    expect(referencedCountOf(sentenceRefused)).toBe(1)
    expect((await api.syllables.list('en')).map((s) => s.id)).toContain(syllable.id)
    await api.appContents.remove(app.id, content.id)
    await expect(api.syllables.usages(syllable.id)).resolves.toEqual([])
    await api.syllables.remove(syllable.id)
    await api.sentences.remove(sentence.id)
    expect((await api.sentences.list('en')).map((s) => s.id)).not.toContain(sentence.id)
  })
})
