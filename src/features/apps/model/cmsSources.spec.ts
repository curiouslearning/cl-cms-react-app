import type { Grapheme, Sound, Word } from '@/shared/api'

import { buildCatalog, cmsSourcesOf, matchOptions, sourcesUsedBy, type PreviewUrls } from './cmsSources'
import { ftmSchemaWithSources } from '@/test/ftmSchemaWithSources'

const T = '2026-10-14T00:00:00.000Z'
const API = 'http://localhost:3000/api/public'

let counter = 0
/** A random-looking UUID, as the API's ids are: hex digits (a–f among them) in every link (QA round 1). */
function uuid(): string {
  counter += 1
  return `b7e4c2a1-9d3f-4a6b-8c5e-${counter.toString(16).padStart(12, 'e')}`
}

function sound(graphemeId: string, label: string, withAudio: boolean, i = 0): Sound {
  const id = uuid()
  return {
    id,
    graphemeId,
    phoneme: { id: uuid(), label, ipa: null },
    hasAudio: withAudio,
    sortOrder: i,
    publicAudioUrl: withAudio ? `${API}/graphemes/${graphemeId}/sounds/${id}/audio` : null,
  }
}

function grapheme(text: string, sounds: (graphemeId: string) => readonly Sound[] = () => []): Grapheme {
  const id = uuid()
  return { id, languageCode: 'en', text, notes: '', hasImage: false, sounds: sounds(id), createdAt: T, updatedAt: `${T}-${text}` }
}

function word(text: string, withAudio: boolean): Word {
  const id = uuid()
  return {
    id,
    languageCode: 'en',
    text,
    hasAudio: withAudio,
    publicAudioUrl: withAudio ? `${API}/words/${id}/audio` : null,
    gloss: null,
    tags: [],
    segments: [],
    createdAt: T,
    updatedAt: `${T}-${text}`,
  }
}

const urls: PreviewUrls = {
  sound: (g, s, version) => `cms:sound/${g}/${s}?v=${version}`,
  word: (w, version) => `cms:word/${w}?v=${version}`,
  syllable: (id, version) => `cms:syllable/${id}?v=${version}`,
  sentence: (id, version) => `cms:sentence/${id}?v=${version}`,
}

const ga = grapheme('a', (g) => [sound(g, '/a/', true)])
const gb = grapheme('b', (g) => [sound(g, '/b/', true)])
const gc = grapheme('c', (g) => [sound(g, '/k/', true, 0), sound(g, '/s/', true, 1)])
const gsh = grapheme('sh', (g) => [sound(g, '/ʃ/', false)])
const graphemes = [ga, gb, gc, gsh]
const wbed = word('bed', true)
const wcat = word('cat', true)
const words = [word('a', false), wbed, wcat, word('ship', false)]
const catalog = () => buildCatalog(graphemes, words, urls)

/** The audio option of `g`'s `i`-th sound. */
function soundOption(g: Grapheme, i = 0) {
  const s = g.sounds[i]
  if (!s) throw new Error('no sound')
  return {
    value: s.publicAudioUrl,
    label: `${g.text} — ${s.phoneme.label}`,
    group: 'Grapheme sounds',
    previewUrl: `cms:sound/${g.id}/${s.id}?v=${g.updatedAt}`,
  }
}
const wordOption = (w: Word) => ({ value: w.publicAudioUrl, label: w.text, group: 'Words', previewUrl: `cms:word/${w.id}?v=${w.updatedAt}` })

describe('cmsSourcesOf: a field’s x-cms-source (spec 009, contract §5)', () => {
  it('reads a string or an array, in the order grapheme, word, audio, without duplicates', () => {
    expect(cmsSourcesOf({ type: 'string', 'x-cms-source': 'grapheme' })).toEqual(['grapheme'])
    expect(cmsSourcesOf({ 'x-cms-source': ['word', 'grapheme', 'word'] })).toEqual(['grapheme', 'word'])
    expect(cmsSourcesOf({ 'x-cms-source': 'audio' })).toEqual(['audio'])
  })

  it('ignores unknown values, other types and fields without it (they stay plain text)', () => {
    expect(cmsSourcesOf({ 'x-cms-source': ['image', 3, 'word'] })).toEqual(['word'])
    expect(cmsSourcesOf({ 'x-cms-source': 'image' })).toEqual([])
    expect(cmsSourcesOf({ 'x-cms-source': { grapheme: true } })).toEqual([])
    expect(cmsSourcesOf({ type: 'string' })).toEqual([])
    expect(cmsSourcesOf(null)).toEqual([])
  })
})

describe('sourcesUsedBy: what a schema needs loaded', () => {
  it('finds every annotation in the FTM schema, through $defs', () => {
    expect([...sourcesUsedBy(ftmSchemaWithSources)].sort()).toEqual(['audio', 'grapheme', 'word'])
  })

  it('is empty for a schema without annotations, and survives cycles', () => {
    expect(sourcesUsedBy({ type: 'object', properties: { a: { type: 'string' } } }).size).toBe(0)
    const cyclic: Record<string, unknown> = { 'x-cms-source': 'word' }
    cyclic['self'] = cyclic
    expect([...sourcesUsedBy(cyclic)]).toEqual(['word'])
  })
})

describe('buildCatalog: the options of a language', () => {
  it('offers graphemes’ texts for "grapheme" and words’ texts for "word"', () => {
    expect(catalog().options(['grapheme'])).toEqual([
      { value: 'a', label: 'a', group: 'Graphemes', previewUrl: null },
      { value: 'b', label: 'b', group: 'Graphemes', previewUrl: null },
      { value: 'c', label: 'c', group: 'Graphemes', previewUrl: null },
      { value: 'sh', label: 'sh', group: 'Graphemes', previewUrl: null },
    ])
    expect(catalog().options(['word']).map((o) => [o.value, o.group])).toEqual([
      ['a', 'Words'],
      ['bed', 'Words'],
      ['cat', 'Words'],
      ['ship', 'Words'],
    ])
  })

  it('puts both in two groups, a text in both groups appearing in each (scenario 2, edge case)', () => {
    const options = catalog().options(['grapheme', 'word'])
    expect(options.map((o) => `${o.group}:${o.value}`)).toEqual([
      'Graphemes:a',
      'Graphemes:b',
      'Graphemes:c',
      'Graphemes:sh',
      'Words:a',
      'Words:bed',
      'Words:cat',
      'Words:ship',
    ])
  })

  it('offers each sound and word with a public recording for "audio", with a CMS preview address (scenario 12)', () => {
    expect(catalog().options(['audio'])).toEqual([
      soundOption(ga),
      soundOption(gb),
      soundOption(gc, 0),
      soundOption(gc, 1),
      wordOption(wbed),
      wordOption(wcat),
    ])
  })

  it('leaves out a recording without a public link (an API that doesn’t send it yet)', () => {
    const old = { ...word('dog', true), publicAudioUrl: null }
    expect(buildCatalog([], [old], urls).options(['audio'])).toEqual([])
  })

  it('gives every field with the same sources the very same array, built once (research R2)', () => {
    const c = catalog()
    expect(c.options(['grapheme', 'word'])).toBe(c.options(['word', 'grapheme']))
    expect(c.options(['grapheme'])).not.toBe(c.options(['word']))
    expect(c.options([])).toEqual([])
  })

  it('finds a value exactly: case and spaces count (edge case)', () => {
    const c = catalog()
    expect(c.find(['grapheme'], 'sh')?.label).toBe('sh')
    expect(c.find(['grapheme'], 'SH')).toBeUndefined()
    expect(c.find(['grapheme'], ' sh')).toBeUndefined()
    expect(c.find(['grapheme'], 'cat')).toBeUndefined()
    expect(c.find(['grapheme', 'word'], 'cat')?.group).toBe('Words')
    expect(c.find(['grapheme', 'word'], 'a')?.group).toBe('Graphemes')
    expect(c.find(['audio'], wcat.publicAudioUrl ?? '')?.label).toBe('cat')
  })
})

describe('matchOptions: the list while typing (scenario 3, QA round 1)', () => {
  it('keeps options whose label contains the text, ignoring case', () => {
    const c = catalog()
    expect(matchOptions(c.options(['grapheme', 'word']), 'A').map((o) => o.value)).toEqual(['a', 'a', 'cat'])
    expect(matchOptions(c.options(['audio']), '/k').map((o) => o.label)).toEqual(['c — /k/'])
  })

  it('narrows an audio list by its labels, never by the links: typing "b" keeps the b options only', () => {
    const audio = catalog().options(['audio'])
    // Every link holds a "b" (in its hex ids), and "public", "graphemes", "audio", "localhost" hold many letters.
    expect(audio.every((o) => o.value.includes('b'))).toBe(true)
    expect(matchOptions(audio, 'b').map((o) => o.label)).toEqual(['b — /b/', 'bed'])
    expect(matchOptions(audio, 'B').map((o) => o.label)).toEqual(['b — /b/', 'bed'])
    expect(matchOptions(audio, 'public')).toEqual([])
    expect(matchOptions(audio, 'localhost')).toEqual([])
    expect(matchOptions(audio, wcat.publicAudioUrl ?? 'x')).toEqual([])
  })

  it('keeps every option for an empty text', () => {
    const options = catalog().options(['grapheme'])
    expect(matchOptions(options, '  ')).toBe(options)
  })
})
