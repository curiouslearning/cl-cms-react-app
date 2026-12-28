/**
 * @jest-environment <rootDir>/src/test/zone-environment.cjs
 * @jest-environment-options {"timeZone": "America/New_York"}
 */
import { DEFAULT_VIEW, queryOf } from './auditParams'

describe('the days of the audit log in a zone with a clock change (Git Issue 171)', () => {
  it.each([
    ['an ordinary winter day', '2026-01-15', '2026-01-15T05:00:00.000Z', '2026-01-16T05:00:00.000Z'],
    ['the 23-hour day the clocks go forward', '2026-03-08', '2026-03-08T05:00:00.000Z', '2026-03-09T04:00:00.000Z'],
    ['the 25-hour day the clocks go back', '2026-11-01', '2026-11-01T04:00:00.000Z', '2026-11-02T05:00:00.000Z'],
  ])('asks for the whole of %s', (_, day, from, to) => {
    expect(queryOf({ ...DEFAULT_VIEW, from: day, to: day })).toMatchObject({ from, to })
  })
})
