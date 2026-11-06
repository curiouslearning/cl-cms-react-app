import type { Grapheme, Sound, Word } from '@/shared/api'

import {
  autoFill,
  fromWord,
  move,
  optionLabel,
  preview,
  removeAt,
  soundOptions,
  spells,
  toSoundIds,
  wordPreview,
  type SegmentOption,
} from './segments'

let next = 0
const sound = (graphemeId: string, label: string): Sound => {
  next += 1
  return { id: `s${String(next)}-${label}`, graphemeId, phoneme: { id: `p-${label}`, label, ipa: null }, hasAudio: false, sortOrder: next, publicAudioUrl: null }
}
const grapheme = (text: string, ...labels: string[]): Grapheme => ({
  id: `g-${text}`,
  languageCode: 'en',
  text,
  notes: '',
  hasImage: false,
  sounds: labels.map((l) => sound(`g-${text}`, l)),
  createdAt: '',
  updatedAt: '',
})
const opt = (graphemeText: string, phonemeLabel: string): SegmentOption => ({ soundId: `${graphemeText}:${phonemeLabel}`, graphemeText, phonemeLabel })

const LANGUAGE = [
  grapheme('c', '/k/', '/s/'),
  grapheme('a', 'a'),
  grapheme('t', 't'),
  grapheme('sh', '/ʃ/'),
  grapheme('s', 's'),
  grapheme('h', 'h'),
  grapheme('ee', '/iː/'),
  grapheme('e', 'e'),
  grapheme('p', 'p'),
  grapheme('x'),
]
const texts = (segments: readonly SegmentOption[]) => segments.map(optionLabel)

describe('segment options (spec 007, US4)', () => {
  it('offers every sound of the language, by grapheme text then sound order, named "text (phoneme)"', () => {
    const options = soundOptions([grapheme('t', 't'), grapheme('c', '/k/', '/s/')])
    expect(texts(options)).toEqual(['c (/k/)', 'c (/s/)', 't (t)'])
    expect(new Set(options.map((o) => o.soundId)).size).toBe(3)
  })

  it('reads a word’s segments in position order, and gives back their sound ids', () => {
    const c = sound('g-c', '/k/')
    const a = sound('g-a', 'a')
    const word: Word = {
      id: 'w',
      languageCode: 'en',
      text: 'ca',
      hasAudio: false,
      publicAudioUrl: null,
      gloss: null,
      tags: [],
      segments: [
        { position: 1, sound: { ...a, graphemeText: 'a' } },
        { position: 0, sound: { ...c, graphemeText: 'c' } },
      ],
      createdAt: '',
      updatedAt: '',
    }
    const segments = fromWord(word)
    expect(texts(segments)).toEqual(['c (/k/)', 'a (a)'])
    expect(toSoundIds(segments)).toEqual([c.id, a.id])
    expect(wordPreview(word)).toBe('c·a')
  })
})

describe('autoFill: greedy longest match from the left (spec 007, US4 scenario 7)', () => {
  it('splits a word into graphemes with each grapheme’s first sound', () => {
    const { segments, unmatched } = autoFill('cat', LANGUAGE)
    expect(texts(segments)).toEqual(['c (/k/)', 'a (a)', 't (t)'])
    expect(unmatched).toEqual([])
  })

  it('prefers the longest grapheme at each position', () => {
    expect(texts(autoFill('sheep', LANGUAGE).segments)).toEqual(['sh (/ʃ/)', 'ee (/iː/)', 'p (p)'])
  })

  it('ignores case', () => {
    expect(texts(autoFill('ChAT', LANGUAGE).segments)).toEqual(['c (/k/)', 'h (h)', 'a (a)', 't (t)'])
  })

  it('skips graphemes without sounds and names the characters nothing matches', () => {
    const { segments, unmatched } = autoFill('taxi', LANGUAGE)
    expect(texts(segments)).toEqual(['t (t)', 'a (a)'])
    expect(unmatched).toEqual(['x', 'i'])
  })

  it('ignores spaces and keeps characters outside the basic plane whole', () => {
    const { segments, unmatched } = autoFill('a 😀t', LANGUAGE)
    expect(texts(segments)).toEqual(['a (a)', 't (t)'])
    expect(unmatched).toEqual(['😀'])
  })

  it('finds nothing without graphemes', () => {
    expect(autoFill('cat', [])).toEqual({ segments: [], unmatched: ['c', 'a', 't'] })
    expect(autoFill('', LANGUAGE)).toEqual({ segments: [], unmatched: [] })
  })
})

describe('spelling check (spec 007, US4 scenario 8)', () => {
  it('compares the joined grapheme texts with the word, ignoring case and spaces', () => {
    expect(spells('cat', [opt('c', '/k/'), opt('a', 'a'), opt('t', 't')])).toBe(true)
    expect(spells('Ship', [opt('sh', '/ʃ/'), opt('i', 'i'), opt('p', 'p')])).toBe(true)
    expect(spells('ice cream', [opt('i', 'i'), opt('ce', 's'), opt('cr', 'kr'), opt('ea', 'iː'), opt('m', 'm')])).toBe(true)
    expect(spells('cat', [opt('c', '/k/'), opt('t', 't')])).toBe(false)
    expect(spells('cat', [])).toBe(false)
  })
})

describe('list edits', () => {
  const list = [opt('c', '/k/'), opt('a', 'a'), opt('t', 't')]

  it('moves a segment earlier or later, staying inside the list', () => {
    expect(texts(move(list, 2, -1))).toEqual(['c (/k/)', 't (t)', 'a (a)'])
    expect(texts(move(list, 0, 1))).toEqual(['a (a)', 'c (/k/)', 't (t)'])
    expect(move(list, 0, -1)).toBe(list)
    expect(move(list, 2, 1)).toBe(list)
  })

  it('removes a segment', () => {
    expect(texts(removeAt(list, 1))).toEqual(['c (/k/)', 't (t)'])
    expect(list).toHaveLength(3)
  })

  it('previews segments joined by a middle dot', () => {
    expect(preview(list)).toBe('c·a·t')
    expect(preview([])).toBe('')
  })
})
