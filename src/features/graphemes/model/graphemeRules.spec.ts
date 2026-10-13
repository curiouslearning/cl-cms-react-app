import type { Grapheme, Sound } from '@/shared/api'

import { audioSummary, detailPath, phonemeText, soundLabels, textProblem } from './graphemeRules'

const sound = (label: string, hasAudio: boolean, ipa: string | null = null): Sound => ({
  id: `s-${label}`,
  graphemeId: 'g',
  phoneme: { id: `p-${label}`, label, ipa },
  hasAudio,
  sortOrder: 0,
  publicAudioUrl: null,
})
const grapheme = (sounds: readonly Sound[]): Grapheme => ({
  id: 'g',
  languageCode: 'en',
  text: 'c',
  notes: '',
  hasImage: false,
  sounds,
  createdAt: '',
  updatedAt: '',
})

describe('grapheme rules (spec 007, US2)', () => {
  it('requires a text that is not only spaces', () => {
    expect(textProblem('  ')).toBe('Text is required.')
    expect(textProblem(' sh ')).toBeNull()
  })

  it('lists sounds as phoneme labels in order', () => {
    expect(soundLabels(grapheme([sound('/k/', true), sound('/s/', false)]))).toBe('/k/, /s/')
    expect(soundLabels(grapheme([]))).toBe('')
  })

  it('counts the sounds that have audio', () => {
    expect(audioSummary([sound('/k/', true), sound('/s/', false)])).toBe('1 of 2')
    expect(audioSummary([])).toBe('no sounds')
  })

  it('shows a phoneme with its IPA when it has one', () => {
    expect(phonemeText({ id: 'p', label: '/k/', ipa: 'k' })).toBe('/k/ [k]')
    expect(phonemeText({ id: 'p', label: 'c', ipa: null })).toBe('c')
  })

  it('addresses a grapheme page by its encoded id', () => {
    expect(detailPath('gr en/c')).toBe('/graphemes/gr%20en%2Fc')
  })
})
