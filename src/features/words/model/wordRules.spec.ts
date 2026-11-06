import { glossProblem, parseTags, tagsProblem, tagsText, wordPath, wordTextProblem } from './wordRules'

describe('word rules (spec 007, US4)', () => {
  it('requires a text that is not only spaces', () => {
    expect(wordTextProblem(' \t ')).toBe('Text is required.')
    expect(wordTextProblem('cat')).toBeNull()
  })

  it('addresses a word page by its encoded id', () => {
    expect(wordPath('wd en/cat')).toBe('/words/wd%20en%2Fcat')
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
