import { deleteBlockReason, normalizeCode, totalGames, validateLanguage } from './languageRules'

const values = { code: 'yo', displayName: 'Yoruba', displayNameNative: '', description: '' }
const lang = (gamesInProduction: number, gamesInDevelopment: number) => ({
  code: 'x',
  displayName: 'X',
  displayNameNative: 'X',
  description: '',
  gamesInProduction,
  gamesInDevelopment,
})

describe('language rules', () => {
  it('normalizes codes to trimmed lowercase', () => {
    expect(normalizeCode('  Haitian-Creole ')).toBe('haitian-creole')
  })

  it('requires a display name, then a code for new languages', () => {
    expect(validateLanguage(values, true)).toBeNull()
    expect(validateLanguage({ ...values, displayName: '  ' }, true)).toBe('Display name is required')
    expect(validateLanguage({ ...values, code: ' ' }, true)).toBe('Lang code is required')
    expect(validateLanguage({ ...values, code: '' }, false)).toBeNull()
  })

  it('allows deleting only languages without games', () => {
    expect(totalGames(lang(1, 2))).toBe(3)
    expect(deleteBlockReason(lang(0, 0))).toBeNull()
    expect(deleteBlockReason(lang(1, 0))).toBe(
      'Cannot delete: this language has 1 game (1 production, 0 development). Remove its content first.',
    )
    expect(deleteBlockReason(lang(2, 1))).toContain('3 games (2 production, 1 development)')
  })
})
