import { GAME_MANIFEST_PURPOSES, GAME_MANIFEST_STATES } from '@/shared/api'

import { personText, purposeLabel, stateLabel } from './manifestLabels'

describe('manifest labels (Git Issues 122 and 123)', () => {
  it('names every purpose', () => {
    expect(GAME_MANIFEST_PURPOSES.map((p) => purposeLabel(p).label)).toEqual(['Language manifest', 'Study', 'Pilot', 'Other'])
  })

  it('says "the CMS" for the system account and the email otherwise', () => {
    expect(personText('system')).toBe('the CMS')
    expect(personText('a@b.org')).toBe('a@b.org')
  })

  it('names every state with its tone', () => {
    expect(GAME_MANIFEST_STATES.map((s) => [stateLabel(s).label, stateLabel(s).tone])).toEqual([
      ['Development', 'grey'],
      ['QA', 'amber'],
      ['Production', 'green'],
    ])
  })
})
