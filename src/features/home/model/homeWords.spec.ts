import type { HomeSummary } from '@/shared/api'
import { homeSummaryJson } from '@/test/contractFixtures'

import { countCards } from './homeWords'

/** Justified cast: the fixture is checked against the contract's `HomeSummary` (`contractFixtures.spec.ts`). */
const FIXTURE = homeSummaryJson as HomeSummary

describe('countCards (Git Issue 111, US2)', () => {
  it('gives the four counts, each with a note and the page that holds them', () => {
    expect(countCards({ ...FIXTURE, languages: FIXTURE.languages.filter((l) => l.library !== null) })).toEqual([
      { label: 'Languages', value: 4, note: '2 active · 1 in setup · 1 retired', to: '/languages' },
      { label: 'Library items missing audio', value: 41, note: 'Across the languages in setup or active', to: '/library' },
      { label: 'UI text not yet approved', value: 7, note: 'Strings missing, in draft or out of date', to: '/ui-text?tab=audit' },
      { label: "Apps that can't be published", value: 1, note: 'Switched on in an active language, with a problem', to: '/publish' },
    ])
  })

  it('says which languages the missing-audio count leaves out, when their library could not be read', () => {
    const [, audio] = countCards(FIXTURE)
    expect(audio?.note).toBe("Hausa not counted: its library couldn't be read")
    const two = countCards({ ...FIXTURE, languages: FIXTURE.languages.map((l) => ({ ...l, library: null })) })
    expect(two[1]?.note).toBe("English and Hausa not counted: their library couldn't be read")
  })
})
