import { render, screen } from '@testing-library/react'

import { LocalTime } from './local-time'

describe('LocalTime (spec 005, D-2)', () => {
  it('shows the compact local time, with the full local time and zone as its tooltip and machine-readable value', () => {
    render(<LocalTime value="2026-10-06T04:41:00.000Z" />)
    const time = screen.getByText('2026-10-06 04:41') // Jest runs in UTC
    expect(time.tagName).toBe('TIME')
    expect(time).toHaveAttribute('dateTime', '2026-10-06T04:41:00.000Z')
    expect(time).toHaveAttribute('title', expect.stringMatching(/October 6, 2026.*4:41:00.*UTC/))
  })

  it('shows an unparseable value as it came, without a tooltip', () => {
    render(<LocalTime value="soon" />)
    expect(screen.getByText('soon')).not.toHaveAttribute('title')
  })
})
