import type { Grapheme, Word } from '@/shared/api'

import { asReference, matchRefOptions, refKindsOf, refKindsUsedBy, refOptions } from './cmsRefs'
import { buildCatalog } from './cmsSources'

const T = '2026-10-01T00:00:00.000Z'
const grapheme = (id: string, text: string, sounds: { id: string; label: string; audio: boolean }[]): Grapheme => ({
  id,
  languageCode: 'en',
  text,
  notes: '',
  hasImage: false,
  sounds: sounds.map((s, i) => ({ id: s.id, graphemeId: id, phoneme: { id: `p${s.id}`, label: s.label, ipa: null }, hasAudio: s.audio, sortOrder: i, publicAudioUrl: null })),
  createdAt: T,
  updatedAt: T,
})
const word = (id: string, text: string, audio: boolean): Word => ({ id, languageCode: 'en', text, hasAudio: audio, publicAudioUrl: null, gloss: null, tags: [], segments: [], createdAt: T, updatedAt: T })
const urls = { sound: (g: string, s: string) => `/g/${g}/s/${s}`, word: (w: string) => `/w/${w}` }
const graphemes = [grapheme('g1', 'c', [{ id: 's1', label: '/k/', audio: true }, { id: 's2', label: '/s/', audio: false }])]
const words = [word('w1', 'cat', true)]

describe('reference fields (spec 013, US5; contract §5.1 x-cms-ref)', () => {
  it('reads a field’s kinds in canonical order, ignoring unknown ones, and every kind a schema uses', () => {
    expect(refKindsOf({ 'x-cms-ref': ['sound', 'grapheme', 'image'] })).toEqual(['grapheme', 'sound'])
    expect(refKindsOf({ 'x-cms-ref': 'grapheme' })).toEqual([])
    expect(refKindsOf({ type: 'string' })).toEqual([])
    expect([...refKindsUsedBy({ properties: { a: { 'x-cms-ref': ['word'] }, b: { items: { 'x-cms-ref': ['sound'] } } } })].sort()).toEqual(['sound', 'word'])
  })

  it('accepts exactly { type, id } of a known kind as a stored reference', () => {
    expect(asReference({ type: 'word', id: 'w1' })).toEqual({ type: 'word', id: 'w1' })
    expect(asReference({ type: 'image', id: 'x' })).toBeNull()
    expect(asReference('c')).toBeNull()
  })

  it('offers graphemes and words by text and one sound per grapheme sound, playable when it has audio', () => {
    expect(refOptions(graphemes, words, urls)).toEqual({
      grapheme: [{ type: 'grapheme', id: 'g1', label: 'c', group: 'Graphemes', previewUrl: null }],
      word: [{ type: 'word', id: 'w1', label: 'cat', group: 'Words', previewUrl: '/w/w1' }],
      sound: [
        { type: 'sound', id: 's1', label: 'c — /k/', group: 'Sounds', previewUrl: '/g/g1/s/s1' },
        { type: 'sound', id: 's2', label: 'c — /s/', group: 'Sounds', previewUrl: null },
      ],
    })
  })

  it('builds the options of a combination of kinds once, and finds a stored reference', () => {
    const catalog = buildCatalog(graphemes, words, urls)
    const both = catalog.references(['word', 'grapheme'])
    expect(both.map((o) => o.label)).toEqual(['c', 'cat'])
    expect(catalog.references(['grapheme', 'word'])).toBe(both)
    expect(catalog.findReference({ type: 'sound', id: 's2' })?.label).toBe('c — /s/')
    expect(catalog.findReference({ type: 'word', id: 'nope' })).toBeUndefined()
    expect(matchRefOptions(catalog.references(['sound']), ' /K/').map((o) => o.id)).toEqual(['s1'])
  })
})
