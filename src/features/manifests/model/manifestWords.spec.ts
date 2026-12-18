import { GAME_MANIFEST_PURPOSES } from '@/shared/api'

import { checkChip, crossCheckCount, crossCheckText, gamesText, partLabel, personText, problemText, purposeLabel, shipChip } from './manifestWords'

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

  it('names each part', () => {
    expect((['engine', 'core', 'lang'] as const).map(partLabel)).toEqual(['Engine', 'Book', 'Language pack'])
  })

  it('says each problem in words, and names an unknown code', () => {
    const entry = { engine: 'wg' }
    const pack = { id: 'i', kind: 'lang', version: 2 } as const
    expect(problemText({ code: 'pinned-version-missing', kind: 'engine', itemId: 'x' }, entry)).toBe('Its pinned engine version no longer exists: pin another version')
    expect(problemText({ code: 'missing-runtime', missing: 'engine-pack' }, entry)).toBe('No engine version: upload the wg engine ZIP')
    expect(problemText({ code: 'missing-runtime', missing: 'engine-record' }, entry)).toBe('The engine "wg" is not set up in the CMS')
    expect(problemText({ code: 'invalid-engine-settings', field: 'url', reason: 'is not https' }, entry)).toBe('Engine settings need fixing: url is not https')
    expect(problemText({ code: 'missing-book-pack', bookSlug: 'fox' }, entry)).toBe('No book version: upload the "fox" book ZIP')
    expect(problemText({ code: 'missing-icon', pack }, entry)).toBe('Language pack v2 has no icon')
    expect(problemText({ code: 'pack-not-ready', pack }, entry)).toBe('Language pack v2 is not ready yet: its files are still being prepared')
    expect(problemText({ code: 'other', unknownCode: 'new' }, entry)).toBe("Can't be shipped (new)")
  })

  it('says whether a game ships: ships, off, or has problems', () => {
    expect(shipChip({ visible: true, enabled: true }).label).toBe('Ships')
    expect(shipChip({ visible: false, enabled: false }).label).toBe('Off')
    expect(shipChip({ visible: false, enabled: true }).label).toBe('Has problems')
  })

  it('names every check status, and no check', () => {
    const labels = (['complete', 'warnings', 'blocking', 'no-requirements', 'check-failed'] as const).map((status) => checkChip({ status, message: null }).label)
    expect(labels).toEqual(['Complete', 'Warnings', 'Short', 'No requirements', "Couldn't run"])
    expect(checkChip(null).label).toBe('Not checked')
  })

  it('counts the short and failed checks for the cross-check notice', () => {
    const entries = [{ check: { status: 'blocking', message: null } }, { check: { status: 'check-failed', message: 'x' } }, { check: { status: 'warnings', message: null } }, { check: null }] as const
    expect(crossCheckCount(entries)).toBe(2)
    expect(crossCheckText(0)).toBeNull()
    expect(crossCheckText(1)).toBe("1 game needs library assets this language doesn't have, or couldn't be checked.")
    expect(crossCheckText(2)).toBe("2 games need library assets this language doesn't have, or couldn't be checked.")
  })
})
