import { aLanguageWithCounts } from '@/test/languages'

import { deleteBlockReason, normalizeCode, seedSummary, totalGames, validateLanguage } from './languageRules'

const values = { code: 'yo', displayName: 'Yoruba', displayNameNative: '', description: '', script: 'Latin' as const, direction: 'ltr' as const }
const lang = (production: number, development: number) => aLanguageWithCounts('x', { production, development })

describe('language rules', () => {
  it('normalizes codes to trimmed lowercase', () => {
    expect(normalizeCode('  Haitian-Creole ')).toBe('haitian-creole')
  })

  it('requires a display name, then a code for new languages', () => {
    expect(validateLanguage(values, true)).toBeNull()
    expect(validateLanguage({ ...values, displayName: '  ' }, true)).toBe('Display name is required')
    expect(validateLanguage({ ...values, code: ' ' }, true)).toBe('Language code is required')
    expect(validateLanguage({ ...values, code: '' }, false)).toBeNull()
  })

  it('allows deleting only languages without games', () => {
    expect(totalGames(lang(1, 2))).toBe(3)
    expect(deleteBlockReason(lang(0, 0))).toBeNull()
    expect(deleteBlockReason(lang(1, 0))).toBe(
      'Cannot delete: this language has 1 game. Remove its content first; once it has library snapshots (a Publish takes one), it can only be retired.',
    )
    expect(deleteBlockReason(lang(2, 1))).toBe('Cannot delete: this language has 3 games. Remove its content first; once it has library snapshots (a Publish takes one), it can only be retired.')
  })

  it('words the seed result with the right plurals', () => {
    expect(seedSummary({ words: 120, sentences: 40 })).toBe('Seeded 120 words and 40 sentences from the English template')
    expect(seedSummary({ words: 1, sentences: 0 })).toBe('Seeded 1 word and 0 sentences from the English template')
  })
})
