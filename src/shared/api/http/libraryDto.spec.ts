import * as fx from '@/test/contractFixtures'

import { decode } from './decode'
import { libraryDecoders } from './libraryDto'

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
  it('makes a relative audioUrl absolute against the API base and versions it with updatedAt', () => {
    const { asset } = libraryDecoders('https://api.test')
    expect(decode(asset, summaryJson).audioUrl).toBe('https://api.test/api/words/' + fx.wordJson.id + '/audio?v=2026-11-01T10%3A00%3A00.000Z')
    expect(decode(libraryDecoders('').asset, summaryJson).audioUrl).toBe(`/api/words/${fx.wordJson.id}/audio?v=2026-11-01T10%3A00%3A00.000Z`)
  })

  it('keeps a null audioUrl and an already absolute one', () => {
    const { asset } = libraryDecoders('https://api.test')
    expect(decode(asset, { ...summaryJson, audioState: 'missing', audioUrl: null }).audioUrl).toBeNull()
    expect(decode(asset, { ...summaryJson, audioUrl: 'https://cdn.test/a.mp3' }).audioUrl).toMatch(/^https:\/\/cdn\.test\/a\.mp3\?v=/)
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

  it.each([
    ['a detail of an unknown type', { type: 'paragraph' }, '$.detail.type'],
    ['a grapheme detail without sounds', { type: 'grapheme', notes: '', hasImage: false }, '$.detail.sounds'],
    ['a word detail without segments', { type: 'word' }, '$.detail.segments'],
  ])('refuses %s', (_, part, path) => {
    expect(() => decode(libraryDecoders('').detail, { ...summaryJson, usedBy: [], detail: part })).toThrow(path)
  })
})
