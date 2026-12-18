import { GAME_MANIFEST_PURPOSES } from '@/shared/api'

import { gamesText, personText, purposeLabel } from './manifestWords'

describe('manifest words (Git Issue 123)', () => {
  it('names every purpose', () => {
    expect(GAME_MANIFEST_PURPOSES.map((p) => purposeLabel(p).label)).toEqual(['Language manifest', 'Study', 'Pilot', 'Other'])
  })

  it('says how many games ship and how many have problems', () => {
    expect(gamesText({ entryCount: 0, visibleCount: 0, problemCount: 0 })).toBe('No games')
    expect(gamesText({ entryCount: 1, visibleCount: 1, problemCount: 0 })).toBe('1 of 1 ship')
    expect(gamesText({ entryCount: 4, visibleCount: 2, problemCount: 1 })).toBe('2 of 4 ship · 1 with problems')
  })

  it('says "the CMS" for the system account and the email otherwise', () => {
    expect(personText('system')).toBe('the CMS')
    expect(personText('a@b.org')).toBe('a@b.org')
  })
})
