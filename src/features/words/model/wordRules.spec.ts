import { wordPath, wordTextProblem } from './wordRules'

describe('word rules (spec 007, US4)', () => {
  it('requires a text that is not only spaces', () => {
    expect(wordTextProblem(' \t ')).toBe('Text is required.')
    expect(wordTextProblem('cat')).toBeNull()
  })

  it('addresses a word page by its encoded id', () => {
    expect(wordPath('wd en/cat')).toBe('/words/wd%20en%2Fcat')
  })
})
