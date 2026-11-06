import { formatDuration } from './duration'

describe('formatDuration (spec 016, US3 scenario 3)', () => {
  it('shows seconds with one decimal, and minutes from 60 s', () => {
    expect([0.8, 0.84, 12, 59.96, 60, 65, 3600].map(formatDuration)).toEqual(['0.8 s', '0.8 s', '12.0 s', '60.0 s', '1:00', '1:05', '60:00'])
  })

  it('shows nothing for a length that is not a finite, non-negative number', () => {
    expect([NaN, Infinity, -1].map(formatDuration)).toEqual(['', '', ''])
  })
})
