import { ApiError } from '../errors'
import { createMockApi } from './createMockApi'
import { seedIds } from './seed'
import { PREVIEW_SEED_IDS } from './seedApps'

const editor = () => createMockApi({ signedInAs: 'user', now: () => new Date('2026-11-06T10:00:00.000Z') })
const file = (type = 'audio/mpeg') => new File(['xyz'], 'f', { type })

async function status(promise: Promise<unknown>): Promise<number | null> {
  try {
    await promise
  } catch (error) {
    if (error instanceof ApiError) return error.status
    throw error
  }
  throw new Error('expected a rejection')
}

describe('mock library: summary (contract §2)', () => {
  it('counts every type with its missing audio, and has no snapshot yet', async () => {
    const { api } = editor()
    expect(await api.library.summary('en')).toEqual({
      languageCode: 'en',
      counts: {
        grapheme: { total: 26, missingAudio: 26 },
        phoneme: { total: 25, missingAudio: 25 },
        syllable: { total: 3, missingAudio: 3 },
        word: { total: 3, missingAudio: 3 },
        sentence: { total: 2, missingAudio: 2 },
      },
      latestSnapshotId: null,
    })
  })

  it('answers zeros for an unknown language and 400 without one', async () => {
    const { api } = editor()
    expect((await api.library.summary('xx')).counts.word).toEqual({ total: 0, missingAudio: 0 })
    expect(await status(api.library.summary(''))).toBe(400)
  })

  it('follows the writes at once: a new word, a recorded syllable, a deleted sentence', async () => {
    const { api } = editor()
    await api.words.create({ languageCode: 'en', text: 'sun', segments: [] })
    const [syllable] = await api.syllables.list('en')
    await api.syllables.uploadAudio(syllable?.id ?? '', file())
    const [sentence] = await api.sentences.list('en')
    await api.sentences.remove(sentence?.id ?? '')
    const { counts } = await api.library.summary('en')
    expect(counts.word.total).toBe(4)
    expect(counts.syllable).toEqual({ total: 3, missingAudio: 2 })
    expect(counts.sentence.total).toBe(1)
  })
})

describe('mock library: assets (contract §2)', () => {
  it('lists a type sorted by text with the contract shape (words: gloss, tags, pronunciation, key, audio)', async () => {
    const { api } = editor()
    const page = await api.library.assets({ language: 'en', type: 'word' })
    expect(page).toMatchObject({ total: 3, limit: 50, offset: 0 })
    expect(page.items.map((a) => a.text)).toEqual(['cat', 'dog', 'map'])
    expect(page.items[0]).toMatchObject({
      id: seedIds.word('cat'),
      key: 'en.word.cat',
      type: 'word',
      languageCode: 'en',
      gloss: 'a small furry pet',
      pronunciation: 'k æ t',
      tags: ['animal', 'pets'],
      audioState: 'missing',
      audioUrl: null,
      soundsWithAudio: null,
      soundsTotal: null,
      usedByApps: [],
    })
  })

  it('derives graphemes (sound counts, audio state, used by) and phonemes (IPA)', async () => {
    const { api } = editor()
    const letters = await api.library.assets({ language: 'en', type: 'grapheme', q: 'c' })
    expect(letters.items).toHaveLength(1)
    expect(letters.items[0]).toMatchObject({
      text: 'c',
      key: 'en.grapheme.c',
      pronunciation: null,
      audioState: 'missing',
      soundsWithAudio: 0,
      soundsTotal: 1,
      usedByApps: [{ appId: PREVIEW_SEED_IDS.app, appName: 'FTM references preview' }],
    })
    const phonemes = await api.library.assets({ language: 'en', type: 'phoneme', q: '/k/' })
    expect(phonemes.items[0]).toMatchObject({ text: '/k/', pronunciation: 'k', key: 'en.phoneme.k' })
    const grapheme = (await api.graphemes.list('en')).find((g) => g.text === 'c')
    await api.graphemes.uploadSoundAudio(grapheme?.id ?? '', grapheme?.sounds[0]?.id ?? '', file())
    expect((await api.library.assets({ language: 'en', type: 'grapheme', q: 'c' })).items[0]).toMatchObject({ audioState: 'linked', soundsWithAudio: 1 })
    expect((await api.library.assets({ language: 'en', type: 'phoneme', q: '/k/' })).items[0]?.audioState).toBe('linked')
  })

  it('filters by q (contains, case-insensitive), audio, usedBy (any, none, an app) and a word tag', async () => {
    const { api } = editor()
    expect((await api.library.assets({ language: 'en', type: 'sentence', q: 'WHERE' })).items.map((a) => a.text)).toEqual(['Where is the dog?'])
    const cat = seedIds.word('cat')
    await api.words.uploadAudio(cat, file())
    expect((await api.library.assets({ language: 'en', type: 'word', audio: 'linked' })).items.map((a) => a.id)).toEqual([cat])
    expect((await api.library.assets({ language: 'en', type: 'word', audio: 'missing' })).total).toBe(2)
    expect((await api.library.assets({ language: 'en', type: 'word', tag: 'pets' })).items.map((a) => a.text)).toEqual(['cat', 'dog'])
    expect((await api.library.assets({ language: 'en', type: 'grapheme', usedBy: 'none' })).items.every((a) => a.usedByApps.length === 0)).toBe(true)
    const used = await api.library.assets({ language: 'en', type: 'grapheme', usedBy: PREVIEW_SEED_IDS.app })
    expect(used.items.length).toBeGreaterThan(0)
    expect(used.total + (await api.library.assets({ language: 'en', type: 'grapheme', usedBy: 'none' })).total).toBe(26)
    expect((await api.library.assets({ language: 'en', type: 'grapheme', usedBy: 'any' })).total).toBe(26)
  })

  it('pages with limit and offset, `total` ignoring paging, and sorts by updatedAt newest first', async () => {
    const { api } = editor()
    const second = await api.library.assets({ language: 'en', type: 'grapheme', limit: 10, offset: 10 })
    expect(second).toMatchObject({ total: 26, limit: 10, offset: 10 })
    expect(second.items.map((a) => a.text)).toEqual([...'klmnopqrst'])
    const beyond = await api.library.assets({ language: 'en', type: 'grapheme', offset: 100 })
    expect(beyond.items).toEqual([])
    expect(beyond.total).toBe(26)
    await api.sentences.update((await api.sentences.list('en'))[1]?.id ?? '', { gloss: 'where' })
    expect((await api.library.assets({ language: 'en', type: 'sentence', sort: 'updatedAt' })).items[0]?.text).toBe('Where is the dog?')
  })

  it('refuses invalid parameters with 400: no language, bad type, q over 100, limit 0 or 201, offset -1, bad audio, an unknown app', async () => {
    const { api } = editor()
    const base = { language: 'en', type: 'word' } as const
    expect(await status(api.library.assets({ ...base, language: '' }))).toBe(400)
    expect(await status(api.library.assets({ language: 'en', type: 'nope' as 'word' }))).toBe(400)
    expect(await status(api.library.assets({ ...base, q: 'x'.repeat(101) }))).toBe(400)
    expect(await status(api.library.assets({ ...base, limit: 0 }))).toBe(400)
    expect(await status(api.library.assets({ ...base, limit: 201 }))).toBe(400)
    expect(await status(api.library.assets({ ...base, offset: -1 }))).toBe(400)
    expect(await status(api.library.assets({ ...base, audio: 'x' as 'missing' }))).toBe(400)
    expect(await status(api.library.assets({ ...base, usedBy: 'no-such-app' }))).toBe(400)
  })

  it('keeps a key when the text changes, and gives a clashing slug a suffix', async () => {
    const { api } = editor()
    const created = await api.words.create({ languageCode: 'en', text: 'Cat!', segments: [] })
    const before = (await api.library.assets({ language: 'en', type: 'word', q: 'cat!' })).items[0]
    expect(before?.key).toBe('en.word.cat-2')
    await api.words.update(created.id, { text: 'kitten' })
    expect((await api.library.asset(created.id)).key).toBe('en.word.cat-2')
  })

  it('gives syllables and sentences a playable audioUrl once they have audio', async () => {
    const { api } = editor()
    const [syllable] = await api.syllables.list('en')
    await api.syllables.uploadAudio(syllable?.id ?? '', file())
    const row = (await api.library.assets({ language: 'en', type: 'syllable' })).items.find((a) => a.id === syllable?.id)
    expect(row).toMatchObject({ audioState: 'linked' })
    expect(row?.audioUrl).toMatch(/^data:audio\/mpeg/)
  })
})

describe('mock library: asset detail and usages (contract §2)', () => {
  it('shows a grapheme with its notes, image flag and sounds, and where it is used (app, contents, references)', async () => {
    const { api } = editor()
    const detail = await api.library.asset(seedIds.grapheme('c'))
    expect(detail.detail).toMatchObject({ type: 'grapheme', notes: '', hasImage: false })
    if (detail.detail.type !== 'grapheme') throw new Error('type')
    expect(detail.detail.sounds).toEqual([
      { id: seedIds.sound('c'), graphemeId: seedIds.grapheme('c'), graphemeText: 'c', phoneme: expect.objectContaining({ label: '/k/', ipa: 'k' }), hasAudio: false, audioUrl: null, sortOrder: 0 },
    ])
    expect(detail.usedBy).toHaveLength(1)
    expect(detail.usedBy[0]).toMatchObject({ appId: PREVIEW_SEED_IDS.app, appName: 'FTM references preview' })
    expect(detail.usedBy[0]?.contents.map((c) => [c.contentName, c.langCode, c.active])).toEqual([
      ['English – outdated letters', 'en', false],
      ['English – ready for 3.0.0', 'en', false],
    ])
    expect(detail.usedBy[0]?.contents[0]?.references.some((r) => r.type === 'sound' && r.id === seedIds.sound('c'))).toBe(true)
  })

  it('shows a word with its segments, a phoneme with the sounds that use it, and a plain syllable and sentence', async () => {
    const { api } = editor()
    const word = await api.library.asset(seedIds.word('cat'))
    if (word.detail.type !== 'word') throw new Error('type')
    expect(word.detail.segments.map((s) => [s.position, s.sound.graphemeText, s.sound.phoneme.label])).toEqual([
      [0, 'c', '/k/'],
      [1, 'a', '/a/'],
      [2, 't', '/t/'],
    ])
    expect(word.usedBy).toEqual([])
    const k = (await api.library.assets({ language: 'en', type: 'phoneme', q: '/k/' })).items[0]
    const phoneme = await api.library.asset(k?.id ?? '')
    if (phoneme.detail.type !== 'phoneme') throw new Error('type')
    expect(phoneme.detail.ipa).toBe('k')
    expect(phoneme.detail.sounds.map((s) => s.graphemeText).sort()).toEqual(['c', 'k'])
    const [syllable] = await api.syllables.list('en')
    expect((await api.library.asset(syllable?.id ?? '')).detail).toEqual({ type: 'syllable' })
    const [sentence] = await api.sentences.list('en')
    expect((await api.library.asset(sentence?.id ?? '')).detail).toEqual({ type: 'sentence' })
  })

  it('answers 404 for an id that is not a live asset, a deleted one included, and lists usages like the type routes', async () => {
    const { api } = editor()
    expect(await status(api.library.asset('nope'))).toBe(404)
    expect(await status(api.library.usages('nope'))).toBe(404)
    const created = await api.words.create({ languageCode: 'en', text: 'gone', segments: [] })
    await api.words.remove(created.id)
    expect(await status(api.library.asset(created.id))).toBe(404)
    expect(await api.library.usages(seedIds.grapheme('c'))).toEqual(await api.graphemes.usages(seedIds.grapheme('c')))
    expect(await api.library.usages(seedIds.word('cat'))).toEqual([])
  })
})

// Git Issue 83: an AI client's picture or recording waits as a draft, apart from the file the apps are served.
describe('mock library: media drafts (Git Issue 83)', () => {
  it('seeds one pending recording draft on the word "map", which is not its audio yet', async () => {
    const { api } = editor()
    const map = await api.library.asset(seedIds.word('map'))
    expect(map.audioState).toBe('missing')
    expect(map.mediaDrafts).toEqual([
      expect.objectContaining({ id: seedIds.mediaDraft, assetId: seedIds.word('map'), assetType: 'word', field: 'audio', soundId: null, status: 'pending', reviewedBy: null }),
    ])
    expect(map.mediaDrafts[0]?.fileUrl).toMatch(/^data:audio\//)
    expect((await api.library.asset(seedIds.word('cat'))).mediaDrafts).toEqual([])
  })

  it('counts the drafts waiting on each listed item and finds the items that have one', async () => {
    const { api } = editor()
    const words = await api.library.assets({ language: 'en', type: 'word' })
    expect(words.items.map((w) => [w.text, w.pendingMediaDrafts])).toEqual([['cat', 0], ['dog', 0], ['map', 1]])
    expect((await api.library.assets({ language: 'en', type: 'word', mediaDrafts: 'pending' })).items.map((w) => w.text)).toEqual(['map'])
    expect((await api.library.assets({ language: 'en', type: 'word', mediaDrafts: 'none' })).items.map((w) => w.text)).toEqual(['cat', 'dog'])
    expect((await api.library.asset(seedIds.word('map'))).pendingMediaDrafts).toBe(1)
    await api.library.acceptMediaDraft(seedIds.mediaDraft)
    expect((await api.library.assets({ language: 'en', type: 'word', mediaDrafts: 'pending' })).total).toBe(0)
  })

  it("accepts a draft: its file becomes the asset's recording and the draft is no longer pending", async () => {
    const { api } = editor()
    const accepted = await api.library.acceptMediaDraft(seedIds.mediaDraft)
    expect(accepted).toMatchObject({ status: 'accepted', reviewedBy: expect.any(String), reviewedAt: '2026-11-06T10:00:00.000Z' })
    const map = await api.library.asset(seedIds.word('map'))
    expect(map.mediaDrafts).toEqual([])
    expect(map.audioState).toBe('linked')
    expect(map.audioUrl).toBe(accepted.fileUrl)
  })

  it('discards a draft and leaves the recording as it was; a reviewed or unknown draft answers 409 or 404', async () => {
    const { api } = editor()
    expect((await api.library.discardMediaDraft(seedIds.mediaDraft)).status).toBe('discarded')
    const map = await api.library.asset(seedIds.word('map'))
    expect(map.mediaDrafts).toEqual([])
    expect(map.audioState).toBe('missing')
    expect(await status(api.library.acceptMediaDraft(seedIds.mediaDraft))).toBe(409)
    expect(await status(api.library.discardMediaDraft('nope'))).toBe(404)
  })

  // As the API (FR-006): any signed-in caller gets a pending draft's file; only accepting and discarding need an editor.
  it("gives a contributor the draft with its file, and lets only editors review it (403 for a contributor)", async () => {
    const { api } = createMockApi({ signedInAs: 'contributor' })
    const drafts = (await api.library.asset(seedIds.word('map'))).mediaDrafts
    expect(drafts).toHaveLength(1)
    expect(drafts[0]?.fileUrl).toMatch(/^data:audio\//)
    expect(await status(api.library.acceptMediaDraft(seedIds.mediaDraft))).toBe(403)
    expect(await status(api.library.discardMediaDraft(seedIds.mediaDraft))).toBe(403)
  })
})

describe('mock library: snapshots (contract §3)', () => {
  it('creates a snapshot with id <lang>-<date>.<n>, a digest, counts and sorted items; the summary then shows it', async () => {
    const { api } = editor()
    const created = await api.library.createSnapshot('en')
    expect(created).toMatchObject({
      id: 'en-2026-11-06.1',
      languageCode: 'en',
      day: '2026-11-06',
      n: 1,
      assetCount: 59,
      counts: { grapheme: 26, phoneme: 25, syllable: 3, word: 3, sentence: 2 },
      unchanged: false,
    })
    expect(created.digest).toMatch(/^[0-9a-f]{64}$/)
    expect(created.items[0]).toMatchObject({ type: 'grapheme', key: 'en.grapheme.a' })
    expect(created.items.at(-1)?.type).toBe('sentence')
    expect(created.items.find((i) => i.key === 'en.word.cat')?.audioFingerprint).toBeNull()
    expect((await api.library.summary('en')).latestSnapshotId).toBe('en-2026-11-06.1')
  })

  it('answers the latest with unchanged: true when nothing changed, and a new number when something did', async () => {
    const { api } = editor()
    await api.library.createSnapshot('en')
    expect(await api.library.createSnapshot('en')).toMatchObject({ id: 'en-2026-11-06.1', unchanged: true })
    await api.words.uploadAudio(seedIds.word('cat'), file())
    const next = await api.library.createSnapshot('en')
    expect(next).toMatchObject({ id: 'en-2026-11-06.2', n: 2, unchanged: false })
    expect(next.items.find((i) => i.key === 'en.word.cat')?.audioFingerprint).toMatch(/^[0-9a-f]{64}$/)
    await api.sentences.update((await api.sentences.list('en'))[0]?.id ?? '', { text: 'The cat sat down.' })
    expect((await api.library.createSnapshot('en')).id).toBe('en-2026-11-06.3')
  })

  it('hides who took a snapshot from contributors (createdBy null), and shows it to editors (T028)', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    await mock.api.library.createSnapshot('en')
    const editorView = await mock.api.library.latestSnapshot('en')
    expect(editorView.createdBy).toEqual(expect.stringContaining('@'))
    mock.controls.signInAs('contributor')
    expect((await mock.api.library.latestSnapshot('en')).createdBy).toBeNull()
    expect((await mock.api.library.snapshot(editorView.id)).createdBy).toBeNull()
    expect((await mock.api.library.snapshots('en')).items[0]?.createdBy).toBeNull()
  })

  it('trims q before matching (T028)', async () => {
    const { api } = createMockApi({ signedInAs: 'user' })
    expect((await api.library.assets({ language: 'en', type: 'sentence', q: '  WHERE  ' })).items.map((a) => a.text)).toEqual(['Where is the dog?'])
  })

  it('reads the latest, one by id and the list newest first; 404 when there is none; 400 for an unknown language; editors only', async () => {
    const { api } = editor()
    expect(await status(api.library.latestSnapshot('en'))).toBe(404)
    expect((await api.library.snapshots('en')).items).toEqual([])
    await api.library.createSnapshot('en')
    await api.words.uploadAudio(seedIds.word('cat'), file())
    await api.library.createSnapshot('en')
    expect((await api.library.latestSnapshot('en')).id).toBe('en-2026-11-06.2')
    expect((await api.library.snapshot('en-2026-11-06.1')).items.length).toBe(59)
    const list = await api.library.snapshots('en', { limit: 1 })
    expect(list).toMatchObject({ total: 2, limit: 1, offset: 0 })
    expect(list.items.map((s) => s.id)).toEqual(['en-2026-11-06.2'])
    expect('items' in (list.items[0] ?? {})).toBe(false)
    expect(await status(api.library.snapshot('nope'))).toBe(404)
    expect(await status(api.library.createSnapshot('xx'))).toBe(400)
    expect(await status(api.library.createSnapshot(' '))).toBe(400)
    const contributor = createMockApi({ signedInAs: 'contributor' }).api
    expect(await status(contributor.library.createSnapshot('en'))).toBe(403)
    expect(await contributor.library.snapshots('en')).toMatchObject({ total: 0 })
  })
})

// Git Issue 39: every recording that was served stays, numbered.
describe('mock library: audio versions (Git Issue 39)', () => {
  const cat = seedIds.word('cat')
  const brief = async (api: ReturnType<typeof editor>['api'], id: string) => (await api.library.audioVersions(id)).map((v) => [v.version, v.current, v.note])

  it('numbers the uploads, newest first, and keeps them through a removal', async () => {
    const { api } = editor()
    expect(await api.library.audioVersions(cat)).toEqual([])
    await api.words.uploadAudio(cat, file())
    await api.words.uploadAudio(cat, file(), ' less echo ')
    expect(await brief(api, cat)).toEqual([[2, true, 'less echo'], [1, false, null]])
    expect((await api.library.audioVersions(cat))[0]).toMatchObject({ assetType: 'word', soundId: null, uploadedBy: expect.any(String), uploadedAt: '2026-11-06T10:00:00.000Z' })
    await api.words.removeAudio(cat)
    expect(await brief(api, cat)).toEqual([[2, false, 'less echo'], [1, false, null]])
  })

  it("numbers a letter's recordings per sound, and has none for a phoneme or an unknown item", async () => {
    const { api } = editor()
    await api.graphemes.uploadSoundAudio(seedIds.grapheme('a'), seedIds.sound('a'), file())
    expect(await api.library.audioVersions(seedIds.grapheme('a'))).toMatchObject([{ assetType: 'grapheme', soundId: seedIds.sound('a'), version: 1 }])
    expect(await api.library.audioVersions(seedIds.phoneme('a'))).toEqual([])
    expect(await status(api.library.audioVersions('nope'))).toBe(404)
  })

  it("makes an accepted draft the next version in its sender's name; a recording from before is version 1, by nobody known", async () => {
    const { api, controls } = editor()
    const map = controls.db.words.find((w) => w.id === seedIds.word('map'))
    if (map) map.audio = { dataUrl: 'data:audio/mpeg;base64,b2xk', type: 'audio/mpeg' }
    const draft = (await api.library.asset(seedIds.word('map'))).mediaDrafts[0]
    await api.library.acceptMediaDraft(seedIds.mediaDraft)
    expect(await api.library.audioVersions(seedIds.word('map'))).toMatchObject([
      { version: 2, current: true, note: draft?.note, uploadedAt: draft?.createdAt, uploadedBy: draft?.createdBy, fileUrl: draft?.fileUrl },
      { version: 1, current: false, note: null, uploadedAt: null, uploadedBy: null },
    ])
  })

  it('hides who uploaded a recording from a contributor', async () => {
    const mock = createMockApi({ signedInAs: 'contributor' })
    const word = mock.controls.db.words.find((w) => w.id === cat)
    const audio = { dataUrl: 'data:audio/mpeg;base64,b2xk', type: 'audio/mpeg' }
    if (word) word.audio = audio
    mock.controls.db.audioVersions.push({ id: 'v1', assetId: cat, assetType: 'word', soundId: null, languageCode: 'en', version: 1, file: audio, note: null, uploadedAt: '2026-11-01T10:00:00.000Z', uploadedBy: 'ed@example.org' })
    expect(await mock.api.library.audioVersions(cat)).toMatchObject([{ uploadedAt: '2026-11-01T10:00:00.000Z', uploadedBy: null }])
  })
})

// Git Issue 40: the review states and history of items and recordings.
describe('mock library: review states (Git Issue 40)', () => {
  const cat = seedIds.word('cat')
  const states = async (api: ReturnType<typeof editor>['api'], id: string) => (await api.library.audioVersions(id)).map((v) => v.review.state)

  it('sets a state with a comment, newest first, and lists by it; an edit marks it changed since', async () => {
    const { api } = editor()
    await api.library.addReview(cat, { state: 'nativeReviewed', comment: ' clear ' })
    await api.library.addReview(cat, { comment: 'said twice' })
    expect((await api.library.reviews(cat)).items).toMatchObject([
      { state: null, comment: 'said twice', via: 'session' },
      { state: 'nativeReviewed', comment: 'clear', audioVersionId: null, createdBy: expect.any(String), createdAt: '2026-11-06T10:00:00.000Z' },
    ])
    const listed = await api.library.assets({ language: 'en', type: 'word', review: 'nativeReviewed' })
    expect(listed.items).toMatchObject([{ id: cat, review: { state: 'nativeReviewed', reviewedAt: '2026-11-06T10:00:00.000Z', changedSince: false } }])
    await api.words.update(cat, { gloss: 'another pet' })
    expect((await api.library.asset(cat)).review).toMatchObject({ state: 'nativeReviewed', changedSince: true })
    // The two filters are apart: the state, changed or not, and the change, in any state.
    expect((await api.library.assets({ language: 'en', type: 'word', review: 'changed' })).items.map((a) => a.id)).toEqual([cat])
    expect((await api.library.assets({ language: 'en', type: 'word', review: 'nativeReviewed' })).total).toBe(1)
  })

  it("counts a letter as changed for its picture and sounds, not for its notes or a sound's recording", async () => {
    const [e, f, g, h] = [seedIds.grapheme('e'), seedIds.grapheme('f'), seedIds.grapheme('g'), seedIds.grapheme('h')]
    const { api } = editor()
    for (const id of [e, f, g, h]) await api.library.addReview(id, { state: 'nativeReviewed' })
    await api.graphemes.update(e, { notes: 'as in egg' })
    await api.graphemes.uploadImage(f, new File(['png'], 'f.png', { type: 'image/png' }))
    await api.graphemes.addSound(g, (await api.phonemes.list('en')).find((p) => p.label === '/k/')?.id ?? '')
    await api.graphemes.uploadSoundAudio(h, seedIds.sound('h'), file())
    const changed = await Promise.all([e, f, g, h].map(async (id) => (await api.library.asset(id)).review.changedSince))
    expect(changed).toEqual([false, true, true, false])
  })

  it("counts a phoneme's IPA for the phoneme, and for the letters and words that show it", async () => {
    const { api } = editor()
    const k = (await api.phonemes.list('en')).find((p) => p.label === '/k/')?.id ?? ''
    const ids = [k, seedIds.grapheme('c'), cat, seedIds.grapheme('b')]
    for (const id of ids) await api.library.addReview(id, { state: 'aiChecked' })
    await api.phonemes.update(k, { ipa: 'kʰ' })
    const changed = await Promise.all(ids.map(async (id) => (await api.library.asset(id)).review.changedSince))
    expect(changed).toEqual([true, true, true, false])
  })

  it('counts a word as changed for its segments, not for its tags', async () => {
    const { api } = editor()
    await api.library.addReview(cat, { state: 'aiChecked' })
    await api.words.update(cat, { tags: ['pets'] })
    expect((await api.library.asset(cat)).review.changedSince).toBe(false)
    await api.words.update(cat, { segments: [seedIds.sound('c')] })
    expect((await api.library.asset(cat)).review.changedSince).toBe(true)
  })

  it("keeps a recording's state apart from the item's and from the next recording's", async () => {
    const { api } = editor()
    await api.words.uploadAudio(cat, file())
    const [first] = await api.library.audioVersions(cat)
    await api.library.addRecordingReview(first?.id ?? '', { state: 'problemFound', comment: 'echo' })
    await api.words.uploadAudio(cat, file())
    expect(await states(api, cat)).toEqual(['notReviewed', 'problemFound'])
    expect((await api.library.asset(cat)).review).toEqual({ state: 'notReviewed', reviewedAt: null, changedSince: false })
    // Each says when the item changed since its own review.
    const changed = async () => (await api.library.audioVersions(cat)).map((v) => v.review.changedSince)
    expect(await changed()).toEqual([false, false])
    await api.words.update(cat, { gloss: 'another pet' })
    expect(await changed()).toEqual([false, true])
  })

  it('refuses a review of an item or a recording whose content is not the one it names', async () => {
    const { api } = editor()
    await api.words.uploadAudio(cat, file())
    const [recording] = await api.library.audioVersions(cat)
    const contentMarker = (await api.library.asset(cat)).contentMarker ?? ''
    await api.library.addReview(cat, { state: 'aiChecked', contentMarker })
    await api.words.update(cat, { tags: ['pets'] })
    await api.library.addRecordingReview(recording?.id ?? '', { state: 'aiChecked', contentMarker })
    await api.words.update(cat, { gloss: 'another pet' })
    const changed = { status: 409, code: 'REVIEW_CONTENT_CHANGED' }
    await expect(api.library.addReview(cat, { state: 'aiChecked', contentMarker })).rejects.toMatchObject(changed)
    await expect(api.library.addRecordingReview(recording?.id ?? '', { state: 'aiChecked', contentMarker })).rejects.toMatchObject(changed)
    expect((await api.library.reviews(cat)).total).toBe(2)
  })

  it('refuses nothing said, a problem without a comment, an unknown item or recording, and a contributor', async () => {
    const { api } = editor()
    expect(await status(api.library.addReview(cat, {}))).toBe(400)
    expect(await status(api.library.addReview(cat, { state: 'problemFound', comment: ' ' }))).toBe(400)
    expect(await status(api.library.addReview('nope', { state: 'aiChecked' }))).toBe(404)
    expect(await status(api.library.addRecordingReview('nope', { state: 'aiChecked' }))).toBe(404)
    const reader = createMockApi({ signedInAs: 'contributor' })
    expect(await status(reader.api.library.addReview(cat, { state: 'aiChecked' }))).toBe(403)
  })

  it("has sample states in the seed, a token's among them, and hides the authors from a contributor", async () => {
    const { api } = createMockApi({ signedInAs: 'contributor' })
    const entries = await api.library.reviews(seedIds.grapheme('b'))
    expect(entries).toMatchObject({ total: 1, limit: 200, offset: 0 })
    expect(entries.items).toMatchObject([{ state: 'aiChecked', via: 'bearer', createdBy: null }])
  })
})
