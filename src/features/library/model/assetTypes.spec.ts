import { ASSET_TABS, hasOwnAudio, nounOf, tabForType, tabOf } from './assetTypes'

describe('asset tabs (spec 016, FR-002)', () => {
  it('lists the five tabs in order with their asset types and names', () => {
    expect(ASSET_TABS.map((t) => [t.id, t.label, t.type, t.noun, t.plural])).toEqual([
      ['letters', 'Letters & sounds', 'grapheme', 'Letter', 'letters'],
      ['phonemes', 'Phonemes', 'phoneme', 'Phoneme', 'phonemes'],
      ['syllables', 'Syllables', 'syllable', 'Syllable', 'syllables'],
      ['words', 'Words', 'word', 'Word', 'words'],
      ['sentences', 'Sentences', 'sentence', 'Sentence', 'sentences'],
    ])
  })

  it('finds a tab by id or by type and names a type', () => {
    expect(tabOf('words').type).toBe('word')
    expect(tabForType('grapheme').id).toBe('letters')
    expect(nounOf('sentence')).toBe('Sentence')
  })

  it('says which types carry their own audio (words, syllables, sentences)', () => {
    expect(['grapheme', 'phoneme', 'syllable', 'word', 'sentence'].map((t) => hasOwnAudio(t as never))).toEqual([false, false, true, true, true])
  })
})
