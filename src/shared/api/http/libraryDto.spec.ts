import * as fx from '@/test/contractFixtures'

import { decode } from './decode'
import { libraryDecoders, librarySnapshotDetail } from './libraryDto'

const summaryJson = {
  id: fx.wordJson.id,
  key: 'sw.word.kitabu',
  type: 'word',
  languageCode: 'sw',
  text: 'kitabu',
  gloss: 'book',
  pronunciation: 'k i t a b u',
  tags: ['school'],
  audioState: 'linked',
  audioUrl: `/api/words/${fx.wordJson.id}/audio`,
  soundsWithAudio: null,
  soundsTotal: null,
  usedByApps: [{ appId: 'a1', appName: 'Feed The Monster' }],
  pendingMediaDrafts: 2,
  createdAt: fx.T,
  updatedAt: '2026-11-01T10:00:00.000Z',
}

const soundJson = {
  id: 's1',
  graphemeId: 'g1',
  graphemeText: 'ki',
  phoneme: { id: 'p1', label: '/ki/', ipa: null },
  hasAudio: true,
  audioUrl: '/api/graphemes/g1/sounds/s1/audio',
  sortOrder: 0,
}

describe('library decoders (contract §1, §2)', () => {
  it('reads how many media drafts wait for review, 0 from an older API (Git Issue 83)', () => {
    const { asset } = libraryDecoders('https://api.test')
    expect(decode(asset, summaryJson).pendingMediaDrafts).toBe(2)
    const { pendingMediaDrafts: _left, ...older } = summaryJson
    expect(decode(asset, older).pendingMediaDrafts).toBe(0)
  })

  it("reads an item's review state; Not reviewed from an older API or for one without a state (Git Issue 40)", () => {
    const { asset } = libraryDecoders('https://api.test')
    const review = { state: 'nativeReviewed', reviewedAt: fx.T, changedSince: true }
    const none = { state: 'notReviewed', reviewedAt: null, changedSince: false }
    expect(decode(asset, { ...summaryJson, review }).review).toEqual(review)
    expect(decode(asset, summaryJson).review).toEqual(none)
    expect(decode(asset, { ...summaryJson, review: null }).review).toEqual(none)
    expect(() => decode(asset, { ...summaryJson, review: { ...review, state: 'approved' } })).toThrow('$.review.state')
  })

  it('makes a relative audioUrl absolute against the API base and versions it with updatedAt', () => {
    const { asset } = libraryDecoders('https://api.test')
    expect(decode(asset, summaryJson).audioUrl).toBe('https://api.test/api/words/' + fx.wordJson.id + '/audio?v=2026-11-01T10%3A00%3A00.000Z')
    expect(decode(libraryDecoders('').asset, summaryJson).audioUrl).toBe(`/api/words/${fx.wordJson.id}/audio?v=2026-11-01T10%3A00%3A00.000Z`)
  })

  it('keeps a null audioUrl and an absolute one on the API origin', () => {
    const { asset } = libraryDecoders('https://api.test')
    expect(decode(asset, { ...summaryJson, audioState: 'missing', audioUrl: null }).audioUrl).toBeNull()
    expect(decode(asset, { ...summaryJson, audioUrl: 'https://api.test/media/a.mp3' }).audioUrl).toMatch(/^https:\/\/api\.test\/media\/a\.mp3\?v=/)
  })

  it.each([
    ['another host', 'https://evil.example/x.mp3'],
    ['another port', 'https://api.test:8443/x.mp3'],
    ['another scheme', 'http://api.test/x.mp3'],
    ['a data address', 'data:audio/mpeg;base64,AAAA'],
    ['a blob address', 'blob:https://api.test/1234'],
    ['a script address', 'javascript:alert(1)'],
  ])('drops %s (T029): the row has no audio address, so no play button', (_, audioUrl) => {
    expect(decode(libraryDecoders('https://api.test').asset, { ...summaryJson, audioUrl }).audioUrl).toBeNull()
    expect(decode(libraryDecoders('').asset, { ...summaryJson, audioUrl }).audioUrl).toBeNull()
  })

  it('drops a protocol-relative address when the base is the page origin (T029)', () => {
    expect(decode(libraryDecoders('').asset, { ...summaryJson, audioUrl: '//evil.example/x.mp3' }).audioUrl).toBeNull()
  })

  it('drops an off-origin address of a sound too (T029)', () => {
    const { detail } = libraryDecoders('https://api.test')
    const word = decode(detail, { ...summaryJson, usedBy: [], detail: { type: 'word', segments: [{ position: 0, sound: { ...soundJson, audioUrl: 'https://evil.example/s.mp3' } }, { position: 1, sound: soundJson }] } })
    expect(word.detail.type === 'word' ? word.detail.segments.map((s) => s.sound.audioUrl) : []).toEqual([null, expect.stringMatching(/^https:\/\/api\.test\/api\/graphemes\/g1\/sounds\/s1\/audio\?v=/)])
  })

  it('checks against the page origin when the base is empty, and against the base when it has a path', () => {
    expect(decode(libraryDecoders('').asset, { ...summaryJson, audioUrl: `${window.location.origin}/api/x.mp3` }).audioUrl).toMatch(/^http:\/\/localhost(:\d+)?\/api\/x\.mp3\?v=/)
    expect(decode(libraryDecoders('https://api.test/v1').asset, { ...summaryJson, audioUrl: '/audio/a' }).audioUrl).toMatch(/^https:\/\/api\.test\/v1\/audio\/a\?v=/)
  })

  it('reads every summary field and drops unknown ones', () => {
    const { asset } = libraryDecoders('')
    const row = decode(asset, { ...summaryJson, extra: true })
    expect(row).toMatchObject({ key: 'sw.word.kitabu', gloss: 'book', pronunciation: 'k i t a b u', tags: ['school'], usedByApps: [{ appId: 'a1', appName: 'Feed The Monster' }] })
    expect('extra' in row).toBe(false)
  })

  it.each([
    ['an unknown type', { ...summaryJson, type: 'paragraph' }, '$.type'],
    ['an unknown audio state', { ...summaryJson, audioState: 'maybe' }, '$.audioState'],
    ['a missing pronunciation', { ...summaryJson, pronunciation: undefined }, '$.pronunciation'],
    ['tags that are not a list', { ...summaryJson, tags: 'x' }, '$.tags'],
  ])('refuses %s', (_, json, path) => {
    expect(() => decode(libraryDecoders('').asset, json)).toThrow(path)
  })

  it('reads a detail per type: grapheme, phoneme, word, syllable, sentence', () => {
    const { detail } = libraryDecoders('https://api.test')
    const grapheme = decode(detail, { ...summaryJson, type: 'grapheme', usedBy: [], detail: { type: 'grapheme', notes: 'n', hasImage: true, sounds: [soundJson] } })
    expect(grapheme.detail).toMatchObject({ type: 'grapheme', notes: 'n', hasImage: true })
    expect(grapheme.detail.type === 'grapheme' && grapheme.detail.sounds[0]?.audioUrl).toMatch(/^https:\/\/api\.test\/api\/graphemes\/g1\/sounds\/s1\/audio\?v=/)
    expect(decode(detail, { ...summaryJson, usedBy: [], detail: { type: 'phoneme', ipa: 'k', sounds: [soundJson] } }).detail).toMatchObject({ type: 'phoneme', ipa: 'k' })
    const word = decode(detail, { ...summaryJson, usedBy: [], detail: { type: 'word', segments: [{ position: 0, sound: soundJson }] } })
    expect(word.detail.type === 'word' && word.detail.segments[0]?.sound.graphemeText).toBe('ki')
    expect(decode(detail, { ...summaryJson, usedBy: [], detail: { type: 'syllable' } }).detail).toEqual({ type: 'syllable' })
    expect(decode(detail, { ...summaryJson, usedBy: [], detail: { type: 'sentence' } }).detail).toEqual({ type: 'sentence' })
  })

  it('reads usedBy with a plain-string reference kind, whatever it is (research R10 G7)', () => {
    const { detail } = libraryDecoders('')
    const usedBy = [
      {
        appId: 'a1',
        appName: 'FTM',
        contents: [{ contentId: 'c1', contentName: 'English', langCode: 'en', active: true, references: [{ path: '/Levels/3/Puzzles/0/x', type: 'image', id: 'i1' }] }],
      },
    ]
    expect(decode(detail, { ...summaryJson, usedBy, detail: { type: 'sentence' } }).usedBy).toEqual(usedBy)
  })

  // Git Issue 83: a token's picture or recording waits as a draft; its file is served only to signed-in people.
  const draftJson = {
    id: 'd1',
    assetId: fx.wordJson.id,
    assetType: 'word',
    field: 'audio',
    soundId: null,
    contentType: 'audio/mpeg',
    bytes: 2048,
    status: 'pending',
    createdAt: fx.T,
    createdBy: 'ai@curiouslearning.org',
    reviewedBy: null,
    reviewedAt: null,
    note: 'less echo',
    fileUrl: '/api/library/media-drafts/d1/file',
  }

  it('reads pending media drafts, the file address made absolute on the API origin (Git Issue 83)', () => {
    const { detail } = libraryDecoders('https://api.test')
    const read = decode(detail, { ...summaryJson, usedBy: [], detail: { type: 'word', segments: [] }, mediaDrafts: [draftJson] })
    expect(read.mediaDrafts).toEqual([{ ...draftJson, fileUrl: 'https://api.test/api/library/media-drafts/d1/file' }])
  })

  it('reads no media drafts from an older API, and drops a draft whose file is elsewhere (Git Issue 83)', () => {
    const { detail } = libraryDecoders('https://api.test')
    expect(decode(detail, { ...summaryJson, usedBy: [], detail: { type: 'sentence' } }).mediaDrafts).toEqual([])
    const elsewhere = decode(detail, { ...summaryJson, usedBy: [], detail: { type: 'sentence' }, mediaDrafts: [{ ...draftJson, fileUrl: 'https://evil.test/x' }] })
    expect(elsewhere.mediaDrafts).toEqual([])
  })

  it('reads a media draft without a note from an older API (Git Issue 39)', () => {
    const { detail } = libraryDecoders('https://api.test')
    const { note: _left, ...older } = draftJson
    expect(decode(detail, { ...summaryJson, usedBy: [], detail: { type: 'sentence' }, mediaDrafts: [older] }).mediaDrafts[0]?.note).toBeNull()
  })

  it("reads an item's recordings, the file address made absolute, and drops one whose file is elsewhere (Git Issue 39)", () => {
    const { audioVersions } = libraryDecoders('https://api.test')
    const known = { id: 'v2', assetId: 'w1', assetType: 'word', soundId: null, version: 2, current: true, contentType: 'audio/mpeg', bytes: 1000, note: 'less echo', uploadedAt: '2026-12-28T09:00:00.000Z', uploadedBy: 'ed@example.org', fileUrl: '/api/library/audio-versions/v2/file' }
    const old = { ...known, id: 'v1', version: 1, current: false, bytes: null, note: null, uploadedAt: null, uploadedBy: null, fileUrl: '/api/library/audio-versions/v1/file' }
    expect(decode(audioVersions, [{ ...known, review: { state: 'aiChecked', reviewedAt: fx.T, changedSince: true } }, old, { ...old, fileUrl: 'https://evil.test/x' }])).toEqual([
      { ...known, review: { state: 'aiChecked', reviewedAt: fx.T, changedSince: true }, fileUrl: 'https://api.test/api/library/audio-versions/v2/file' },
      // Git Issue 40: an API without review states.
      { ...old, review: { state: 'notReviewed', reviewedAt: null, changedSince: false }, fileUrl: 'https://api.test/api/library/audio-versions/v1/file' },
    ])
  })

  it('refuses a media draft of an unknown field (Git Issue 83)', () => {
    const { detail } = libraryDecoders('')
    expect(() => decode(detail, { ...summaryJson, usedBy: [], detail: { type: 'sentence' }, mediaDrafts: [{ ...draftJson, field: 'video' }] })).toThrow('$.mediaDrafts[0].field')
  })

  it.each([
    ['a detail of an unknown type', { type: 'paragraph' }, '$.detail.type'],
    ['a grapheme detail without sounds', { type: 'grapheme', notes: '', hasImage: false }, '$.detail.sounds'],
    ['a word detail without segments', { type: 'word' }, '$.detail.segments'],
  ])('refuses %s', (_, part, path) => {
    expect(() => decode(libraryDecoders('').detail, { ...summaryJson, usedBy: [], detail: part })).toThrow(path)
  })
})

describe('snapshot items (Git Issue #43)', () => {
  const snapshotJson = {
    id: 'en-2026-12-10.1',
    languageCode: 'en',
    day: '2026-12-10',
    n: 1,
    digest: 'a'.repeat(64),
    assetCount: 2,
    counts: { grapheme: 1, phoneme: 0, syllable: 0, word: 0, sentence: 0 },
    createdAt: fx.T,
    createdBy: null,
  }
  const item = (type: string, key: string, text: string) => ({ assetId: key, type, key, text, contentFingerprint: 'b'.repeat(64), audioFingerprint: null })

  it('reads an item of the parent app UI text next to the library types', () => {
    const items = [item('grapheme', 'en.grapheme.a', 'a'), item('ui_text', 'en.ui_text.common-tryagain', 'Try again')]
    expect(decode(librarySnapshotDetail, { ...snapshotJson, items }).items).toEqual(items)
  })

  it('still refuses an item of an unknown type', () => {
    expect(() => decode(librarySnapshotDetail, { ...snapshotJson, items: [item('paragraph', 'en.paragraph.x', 'x')] })).toThrow('$.items[0].type')
  })
})
