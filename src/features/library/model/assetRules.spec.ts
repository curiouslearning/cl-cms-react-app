import { phonemeIpaProblem, phonemeLabelProblem, sentenceGlossProblem, sentenceTextProblem, syllableTextProblem } from './assetRules'

describe('asset field rules (spec 016, FR-021)', () => {
  it('requires a phoneme label', () => {
    expect(phonemeLabelProblem(' ')).toBe('Label is required.')
    expect(phonemeLabelProblem('/k/')).toBeNull()
  })

  it('takes a phoneme label and an IPA of at most 100 characters (T028)', () => {
    expect(phonemeLabelProblem('x'.repeat(100))).toBeNull()
    expect(phonemeLabelProblem('x'.repeat(101))).toBe('Label must be at most 100 characters.')
    expect(phonemeIpaProblem('')).toBeNull()
    expect(phonemeIpaProblem('ə'.repeat(100))).toBeNull()
    expect(phonemeIpaProblem('ə'.repeat(101))).toBe('IPA must be at most 100 characters.')
  })

  it('takes a syllable of 1 to 100 characters', () => {
    expect(syllableTextProblem('  ')).toBe('Text is required.')
    expect(syllableTextProblem('x'.repeat(100))).toBeNull()
    expect(syllableTextProblem('x'.repeat(101))).toBe('Text must be at most 100 characters.')
  })

  it('takes a sentence of 1 to 500 characters and a gloss of at most 500', () => {
    expect(sentenceTextProblem('')).toBe('Text is required.')
    expect(sentenceTextProblem('x'.repeat(500))).toBeNull()
    expect(sentenceTextProblem('x'.repeat(501))).toBe('Text must be at most 500 characters.')
    expect(sentenceGlossProblem('')).toBeNull()
    expect(sentenceGlossProblem('x'.repeat(501))).toBe('Gloss must be at most 500 characters.')
  })
})
