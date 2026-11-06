import { phonemeText, textProblem } from './graphemeRules'

describe('grapheme rules (spec 007, US2)', () => {
  it('requires a text that is not only spaces', () => {
    expect(textProblem('  ')).toBe('Text is required.')
    expect(textProblem(' sh ')).toBeNull()
  })

  it('takes at most 100 characters (T028)', () => {
    expect(textProblem('x'.repeat(100))).toBeNull()
    expect(textProblem('x'.repeat(101))).toBe('Text must be at most 100 characters.')
  })

  it('shows a phoneme with its IPA when it has one', () => {
    expect(phonemeText({ id: 'p', label: '/k/', ipa: 'k' })).toBe('/k/ [k]')
    expect(phonemeText({ id: 'p', label: 'c', ipa: null })).toBe('c')
  })
})
