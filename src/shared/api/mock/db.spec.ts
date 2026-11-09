import { createDb, findCore, findEngine, findLanguage, lineage, newId, newUuid, toInventoryItem, withCounts } from './db'
import { defaultSeed } from './seed'

describe('mock database', () => {
  it('creates independent copies of the seed', () => {
    const a = createDb(defaultSeed())
    const b = createDb(defaultSeed())
    a.languages.pop()
    expect(b.languages).toHaveLength(defaultSeed().languages.length)
  })

  it('has a seed whose content references exist', () => {
    const db = createDb(defaultSeed())
    for (const item of db.items) {
      expect(findEngine(db, item.engineSlug)).toBeDefined()
      if (item.bookSlug) expect(findCore(db, item.engineSlug, item.bookSlug)).toBeDefined()
      if (item.langCode) expect(findLanguage(db, item.langCode)).toBeDefined()
    }
    for (const engine of db.engines) expect(db.engineSlugs).toContain(engine.slug)
    const ids = db.items.map((i) => i.id)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('has a lexicon seed whose references exist (spec 007)', () => {
    const db = createDb(defaultSeed())
    for (const g of db.graphemes) expect(findLanguage(db, g.languageCode)).toBeDefined()
    for (const s of db.sounds) {
      const grapheme = db.graphemes.find((g) => g.id === s.graphemeId)
      const phoneme = db.phonemes.find((p) => p.id === s.phonemeId)
      expect(phoneme?.languageCode).toBe(grapheme?.languageCode)
    }
    for (const w of db.words) {
      for (const soundId of w.segments) expect(db.sounds.some((s) => s.id === soundId)).toBe(true)
    }
    const ids = [...db.graphemes, ...db.phonemes, ...db.sounds, ...db.words].map((r) => r.id)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('uses UUIDs for lexicon and app ids, as the API does, so references match the compiled id pattern (spec 013)', () => {
    const db = createDb(defaultSeed())
    const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/
    for (const r of [...db.graphemes, ...db.phonemes, ...db.sounds, ...db.words, ...db.apps, ...db.appContents]) expect(r.id).toMatch(uuid)
    expect(newUuid(db)).toMatch(uuid)
    expect(newUuid(db)).not.toBe(newUuid(db))
  })

  it('has an app seed whose references exist (spec 008)', () => {
    const db = createDb(defaultSeed())
    for (const c of db.appContents) {
      const app = db.apps.find((a) => a.id === c.appId)
      expect(app).toBeDefined()
      expect(c.schemaVersion).toBe(app?.schemaVersion)
      expect(findLanguage(db, c.langCode)).toBeDefined()
    }
    const ids = [...db.apps, ...db.appContents].map((r) => r.id)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('leaves at least one language without content so it can be deleted', () => {
    const db = createDb(defaultSeed())
    const empty = db.languages.map((l) => withCounts(db, l)).filter((l) => l.gamesInProduction + l.gamesInDevelopment === 0)
    expect(empty.map((l) => l.code)).toEqual(['zu', 'bn'])
  })

  it('counts distinct games per language and channel', () => {
    const db = createDb(defaultSeed())
    const en = findLanguage(db, 'en')
    expect(en).toBeDefined()
    if (!en) return
    // Production: feed-the-monster, word-garden/the-fox, story-reader/lost-kite.
    // Development: feed-the-monster v2, word-garden/big-tree, sight-words.
    expect(withCounts(db, en)).toMatchObject({ gamesInProduction: 3, gamesInDevelopment: 3 })
  })

  it('projects items to inventory rows with titles and language names', () => {
    const db = createDb(defaultSeed())
    const lang = db.items.find((i) => i.kind === 'lang' && i.bookSlug === 'the-fox' && i.langCode === 'sw')
    expect(lang).toBeDefined()
    if (!lang) return
    expect(toInventoryItem(db, lang)).toMatchObject({
      engineTitle: 'Word Garden',
      engineHasCoreLevel: true,
      bookTitle: 'The Fox',
      languageDisplayName: 'Swahili',
    })
  })

  it('lists a pack lineage newest first', () => {
    const db = createDb(defaultSeed())
    const versions = lineage(db, { kind: 'lang', engineSlug: 'feed-the-monster', bookSlug: null, langCode: 'en' }).map(
      (i) => i.version,
    )
    expect(versions).toEqual([2, 1])
  })

  it('issues unique ids', () => {
    const db = createDb(defaultSeed())
    expect(newId(db, 'x')).not.toBe(newId(db, 'x'))
  })
})
