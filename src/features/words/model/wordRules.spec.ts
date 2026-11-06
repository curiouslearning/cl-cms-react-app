import { glossProblem, parseTags, tagsProblem, tagsText, wordTextProblem } from './wordRules'

describe('word rules (spec 007, US4)', () => {
  it('requires a text that is not only spaces', () => {
    expect(wordTextProblem(' \t ')).toBe('Text is required.')
    expect(wordTextProblem('cat')).toBeNull()
  })

  it('takes at most 100 characters, counted as characters (T028)', () => {
    expect(wordTextProblem('x'.repeat(100))).toBeNull()
    expect(wordTextProblem('x'.repeat(101))).toBe('Text must be at most 100 characters.')
    expect(wordTextProblem('😀'.repeat(100))).toBeNull()
    expect(wordTextProblem('😀'.repeat(101))).toBe('Text must be at most 100 characters.')
  })
})

describe('word tags in NFC and by characters (T028)', () => {
  it('normalises tags to NFC, so one letter typed two ways is one tag', () => {
    expect(parseTags('e\u0301, \u00e9')).toEqual(['\u00e9', '\u00e9'])
    expect(tagsProblem(parseTags('e\u0301, \u00e9'))).toBe('Tags must not repeat ("\u00e9").')
  })

  it('cuts the "too long" snippet on characters, never inside one', () => {
    expect(tagsProblem(['😀'.repeat(41)])).toBe(`Each tag must be at most 40 characters ("${'😀'.repeat(12)}…" is too long).`)
  })
})

describe('word gloss and tags rules (spec 016, FR-029)', () => {
  it('reads tags from a comma-separated list, trimmed, without empty entries', () => {
    expect(parseTags(' animal , pets,, ')).toEqual(['animal', 'pets'])
    expect(parseTags('')).toEqual([])
    expect(tagsText(['animal', 'pets'])).toBe('animal, pets')
  })

  it('accepts a gloss of at most 500 characters', () => {
    expect(glossProblem('x'.repeat(500))).toBeNull()
    expect(glossProblem(`${' '.repeat(10)}${'x'.repeat(500)}`)).toBeNull()
    expect(glossProblem('x'.repeat(501))).toBe('Gloss must be at most 500 characters.')
  })

  it('accepts up to 20 tags of at most 40 characters, with no repeats', () => {
    expect(tagsProblem(Array.from({ length: 20 }, (_, i) => `t${String(i)}`))).toBeNull()
    expect(tagsProblem(Array.from({ length: 21 }, (_, i) => `t${String(i)}`))).toBe('Use at most 20 tags.')
    expect(tagsProblem(['x'.repeat(40)])).toBeNull()
    expect(tagsProblem(['x'.repeat(41)])).toMatch(/at most 40 characters/)
    expect(tagsProblem(['a', 'b', 'a'])).toBe('Tags must not repeat ("a").')
  })
})
