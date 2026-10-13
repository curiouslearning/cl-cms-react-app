import type { Grapheme, Sound, Word } from '@/shared/api'

import { buildCatalog, cmsSourcesOf, matchOptions, sourcesUsedBy, type PreviewUrls } from './cmsSources'
import { ftmSchemaWithSources } from '@/test/ftmSchemaWithSources'

const T = '2026-10-14T00:00:00.000Z'
const link = (path: string) => `https://api.example.org/api/public/${path}/audio`

function sound(graphemeId: string, label: string, withAudio: boolean, i = 0): Sound {
  const id = `${graphemeId}-s${String(i)}`
  return {
    id,
    graphemeId,
    phoneme: { id: `p-${label}`, label, ipa: null },
    hasAudio: withAudio,
    sortOrder: i,
    publicAudioUrl: withAudio ? link(`graphemes/${graphemeId}/sounds/${id}`) : null,
  }
}

function grapheme(text: string, sounds: readonly Sound[] = []): Grapheme {
  return { id: `g-${text}`, languageCode: 'en', text, notes: '', hasImage: false, sounds, createdAt: T, updatedAt: `${T}-${text}` }
}

function word(text: string, withAudio: boolean): Word {
  const id = `w-${text}`
  return {
    id,
    languageCode: 'en',
    text,
    hasAudio: withAudio,
    publicAudioUrl: withAudio ? link(`words/${id}`) : null,
    segments: [],
    createdAt: T,
    updatedAt: `${T}-${text}`,
  }
}

const urls: PreviewUrls = {
  sound: (g, s, version) => `cms:sound/${g}/${s}?v=${version}`,
  word: (w, version) => `cms:word/${w}?v=${version}`,
}

const graphemes = [
  grapheme('a', [sound('g-a', '/a/', true)]),
  grapheme('c', [sound('g-c', '/k/', true, 0), sound('g-c', '/s/', true, 1)]),
  grapheme('sh', [sound('g-sh', '/ʃ/', false)]),
]
const words = [word('a', false), word('cat', true), word('ship', false)]
const catalog = () => buildCatalog(graphemes, words, urls)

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
      { value: 'c', label: 'c', group: 'Graphemes', previewUrl: null },
      { value: 'sh', label: 'sh', group: 'Graphemes', previewUrl: null },
    ])
    expect(catalog().options(['word']).map((o) => [o.value, o.group])).toEqual([
      ['a', 'Words'],
      ['cat', 'Words'],
      ['ship', 'Words'],
    ])
  })

  it('puts both in two groups, a text in both groups appearing in each (scenario 2, edge case)', () => {
    const options = catalog().options(['grapheme', 'word'])
    expect(options.map((o) => `${o.group}:${o.value}`)).toEqual([
      'Graphemes:a',
      'Graphemes:c',
      'Graphemes:sh',
      'Words:a',
      'Words:cat',
      'Words:ship',
    ])
  })

  it('offers each sound and word with a public recording for "audio", with a CMS preview address (scenario 12)', () => {
    expect(catalog().options(['audio'])).toEqual([
      { value: link('graphemes/g-a/sounds/g-a-s0'), label: 'a — /a/', group: 'Grapheme sounds', previewUrl: `cms:sound/g-a/g-a-s0?v=${T}-a` },
      { value: link('graphemes/g-c/sounds/g-c-s0'), label: 'c — /k/', group: 'Grapheme sounds', previewUrl: `cms:sound/g-c/g-c-s0?v=${T}-c` },
      { value: link('graphemes/g-c/sounds/g-c-s1'), label: 'c — /s/', group: 'Grapheme sounds', previewUrl: `cms:sound/g-c/g-c-s1?v=${T}-c` },
      { value: link('words/w-cat'), label: 'cat', group: 'Words', previewUrl: `cms:word/w-cat?v=${T}-cat` },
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
    expect(c.find(['audio'], link('words/w-cat'))?.label).toBe('cat')
  })
})

describe('matchOptions: the list while typing (scenario 3)', () => {
  it('keeps options whose label or value contains the text, ignoring case', () => {
    const c = catalog()
    expect(matchOptions(c.options(['grapheme', 'word']), 'A').map((o) => o.value)).toEqual(['a', 'a', 'cat'])
    expect(matchOptions(c.options(['audio']), '/k').map((o) => o.label)).toEqual(['c — /k/'])
    expect(matchOptions(c.options(['audio']), 'words/w-cat').map((o) => o.label)).toEqual(['cat'])
  })

  it('keeps every option for an empty text', () => {
    const options = catalog().options(['grapheme'])
    expect(matchOptions(options, '  ')).toBe(options)
  })
})
