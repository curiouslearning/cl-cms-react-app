import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { LocalTime } from './local-time'

describe('LocalTime (spec 005, D-2, T008)', () => {
  it('shows the compact local time, with the machine-readable value', () => {
    render(<LocalTime value="2026-10-06T04:41:00.000Z" />)
    const time = screen.getByText('2026-10-06 04:41') // Jest runs in UTC
    expect(time.tagName).toBe('TIME')
    expect(time).toHaveAttribute('dateTime', '2026-10-06T04:41:00.000Z')
  })

  it('gives keyboard and screen-reader users the full local time and zone, not only mouse users (QA)', async () => {
    render(
      <>
        <button type="button">before</button>
        <LocalTime value="2026-10-06T04:41:00.000Z" />
      </>,
    )
    const time = screen.getByText('2026-10-06 04:41')
    // Reachable with Tab, described by the full time, which the tooltip shows on focus as on hover.
    await userEvent.tab()
    await userEvent.tab()
    expect(time).toHaveFocus()
    expect(time).toHaveAccessibleDescription(expect.stringMatching(/October 6, 2026.*4:41:00.*UTC/))
    expect(time).toHaveAttribute('data-full', expect.stringMatching(/October 6, 2026.*UTC/))
    expect(time).not.toHaveAttribute('title') // a title tooltip is mouse-only
  })

  it('shows an unparseable value as it came, not focusable and without a tooltip', () => {
    render(<LocalTime value="soon" />)
    const time = screen.getByText('soon')
    expect(time).not.toHaveAttribute('tabindex')
    expect(time).not.toHaveAttribute('data-full')
  })
})
