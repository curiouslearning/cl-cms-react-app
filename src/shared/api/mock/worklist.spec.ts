import type { RecordedType, RequirementRule, WorklistItem } from '../types'
import { createMockApi } from './createMockApi'
import { seedIds } from './seed'

const mp3 = () => new File(['id3'], 'a.mp3', { type: 'audio/mpeg' })
const rule = (assetType: RequirementRule['assetType'], minCount: number, audio = true): RequirementRule => ({
  key: `${assetType}s`,
  label: assetType,
  assetType,
  filter: {},
  minCount,
  validations: audio ? [{ type: 'audioRequired', severity: 'blocking' }] : [],
})
const names = (items: readonly WorklistItem[]) => items.map((item) => `${item.type} ${item.text}`)

/** English, with a list saved for its first game. */
async function withList(rules: readonly RequirementRule[]) {
  const mock = createMockApi({ signedInAs: 'admin' })
  const game = (await mock.api.library.worklist('en')).games[0]
  const engineSlug = game?.appId.split(/::?/)[0] ?? ''
  await mock.api.requirements.save({ engineSlug, coreSlug: null }, { note: '', rules, baseRevision: null })
  return { ...mock, appId: game?.appId ?? '' }
}

describe('mock recording worklist (Git Issue 41, API DEVSPEC section 42)', () => {
  it('lists what the library counts as missing audio, phonemes left out, by type then text', async () => {
    const { api } = createMockApi({ signedInAs: 'contributor' })
    const { counts } = await api.library.summary('en')
    const list = await api.library.worklist('en', { limit: 200 })
    expect(list.counts).toEqual({
      grapheme: counts.grapheme.missingAudio,
      syllable: counts.syllable.missingAudio,
      word: counts.word.missingAudio,
      sentence: counts.sentence.missingAudio,
    })
    expect(list.total).toBe(list.items.length)
    expect(names(list.items).filter((name) => name.startsWith('word'))).toEqual(['word cat', 'word dog', 'word map'])
    expect(list.items.every((item) => (item.sounds === null) === (item.type !== 'grapheme'))).toBe(true)
  })

  it("names a letter's unrecorded sounds, and drops an item once it is recorded", async () => {
    const { api } = createMockApi({ signedInAs: 'user' })
    const letter = async () => (await api.library.worklist('en', { type: 'grapheme' })).items.find((item) => item.id === seedIds.grapheme('c'))
    const sounds = (await letter())?.sounds ?? []
    expect(sounds.length).toBeGreaterThan(0)
    for (const sound of sounds) await api.graphemes.uploadSoundAudio(seedIds.grapheme('c'), sound.id, mp3())
    expect(await letter()).toBeUndefined()
    await api.words.uploadAudio(seedIds.word('cat'), mp3())
    expect(names((await api.library.worklist('en', { type: 'word' })).items)).toEqual(['word dog', 'word map'])
  })

  it('puts what a game needs recorded first, and counts what its rules ask for beyond the library', async () => {
    const { api, appId } = await withList([rule('word', 10)])
    const list = await api.library.worklist('en')
    expect(names(list.items.slice(0, 3))).toEqual(['word cat', 'word dog', 'word map'])
    expect(list.items[0]?.neededBy.map((game) => game.appId)).toContain(appId)
    expect(list.games.find((game) => game.appId === appId)).toMatchObject({ short: 10, toRecord: 3, notInLibrary: 7 })
    expect((await api.library.worklist('en', { neededBy: 'any' })).total).toBe(3)
    expect((await api.library.worklist('en', { neededBy: appId, limit: 2, offset: 2 })).items).toHaveLength(1)
  })

  it('counts a letter as needed for the phoneme its unrecorded sound uses, and nothing for a rule without audio', async () => {
    const phonemes = await withList([rule('phoneme', 1)])
    const needed = await phonemes.api.library.worklist('en', { neededBy: 'any' })
    expect(needed.total).toBeGreaterThan(0)
    expect(needed.items.every((item) => item.type === 'grapheme')).toBe(true)
    const words = await withList([rule('word', 1, false)])
    expect((await words.api.library.worklist('en', { neededBy: 'any' })).total).toBe(0)
  })

  it('needs no recording for a rule already met, nor for an item whose text is too long for the rule', async () => {
    const met = await withList([rule('word', 1)])
    await met.api.words.uploadAudio(seedIds.word('cat'), mp3())
    const list = await met.api.library.worklist('en', { type: 'word' })
    expect(names(list.items)).toEqual(['word dog', 'word map'])
    expect(list.items.flatMap((item) => item.neededBy)).toEqual([])
    expect(list.games.find((game) => game.appId === met.appId)).toMatchObject({ short: 0, toRecord: 0 })
    const long = await withList([{ ...rule('word', 3), validations: [...rule('word', 3).validations, { type: 'maxTextLength', severity: 'blocking', max: 2 }] }])
    expect((await long.api.library.worklist('en', { neededBy: 'any' })).total).toBe(0)
    expect((await long.api.library.worklist('en')).games.find((game) => game.appId === long.appId)).toMatchObject({ short: 3, toRecord: 0 })
  })

  it('needs no recording that a rule only warns about', async () => {
    const { api, appId } = await withList([{ ...rule('word', 10), validations: [{ type: 'audioRequired', severity: 'warning' }] }])
    expect((await api.library.worklist('en', { neededBy: 'any' })).total).toBe(0)
    expect((await api.library.worklist('en')).games.find((game) => game.appId === appId)).toMatchObject({ short: 7, toRecord: 0 })
  })

  it('says which recording waits for review, not a picture', async () => {
    const { api, controls } = createMockApi({ signedInAs: 'user' })
    const draft = controls.db.mediaDrafts[0]
    if (!draft) throw new Error('The seed has no media draft')
    const sound = controls.db.sounds.find((s) => s.graphemeId === seedIds.grapheme('c'))
    controls.db.mediaDrafts = [
      { ...draft, id: 'd1', assetId: seedIds.word('cat'), assetType: 'word', field: 'audio', soundId: null, status: 'pending' },
      { ...draft, id: 'd2', assetId: seedIds.word('dog'), assetType: 'word', field: 'image', soundId: null, status: 'pending' },
      { ...draft, id: 'd3', assetId: seedIds.grapheme('c'), assetType: 'grapheme', field: 'audio', soundId: sound?.id ?? null, status: 'pending' },
    ]
    const { items } = await api.library.worklist('en', { limit: 200 })
    const of = (id: string) => items.find((item) => item.id === id)
    expect([of(seedIds.word('cat'))?.pendingDraft, of(seedIds.word('dog'))?.pendingDraft]).toEqual([true, false])
    expect(of(seedIds.grapheme('c'))).toMatchObject({ pendingDraft: null, sounds: [{ id: sound?.id, pendingDraft: true }] })
  })

  it('orders texts as the API does, whatever the language of the machine', async () => {
    const { api } = createMockApi({ signedInAs: 'user' })
    for (const text of ['éclair', 'Dog', 'zebra']) await api.words.create({ languageCode: 'en', text, segments: [] })
    // `localeCompare` without a locale follows the machine's language: the order must not rest on it.
    const compare = jest.spyOn(String.prototype, 'localeCompare').mockReturnValue(0)
    const texts = (await api.library.worklist('en', { type: 'word' })).items.map((item) => item.text)
    compare.mockRestore()
    expect(texts).toEqual(['cat', 'dog', 'Dog', 'éclair', 'map', 'zebra'])
  })

  it.each([{ limit: 0 }, { limit: 201 }, { limit: 1.5 }, { offset: -1 }, { type: 'phoneme' as RecordedType }])('refuses %j', async (query) => {
    const { api } = createMockApi({ signedInAs: 'user' })
    await expect(api.library.worklist('en', query)).rejects.toMatchObject({ status: 400 })
  })

  it('refuses an unknown language and a game that is not switched on', async () => {
    const { api } = createMockApi({ signedInAs: 'user' })
    await expect(api.library.worklist('xx')).rejects.toMatchObject({ status: 404 })
    await expect(api.library.worklist('en', { neededBy: 'gone::en' })).rejects.toMatchObject({ status: 400 })
  })
})
