import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { renderThemed } from '@/test/style'

import { LocalTime } from './local-time'

/** As the token and manifest tables use it: in the last cell of a scrolling table container. */
function InTable({ value }: { readonly value: string }) {
  return (
    <div style={{ overflowX: 'auto' }} data-testid="scroller">
      <table>
        <tbody>
          <tr>
            <td>
              <button type="button">before</button>
            </td>
            <td>
              <LocalTime value={value} />
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  )
}

describe('LocalTime (spec 005, D-2, T008, T011)', () => {
  it('shows the compact local time, with the machine-readable value', () => {
    renderThemed(<LocalTime value="2026-10-06T04:41:00.000Z" />)
    const time = screen.getByText('2026-10-06 04:41') // Jest runs in UTC
    expect(time.tagName).toBe('TIME')
    expect(time).toHaveAttribute('dateTime', '2026-10-06T04:41:00.000Z')
  })

  it('is named by the visible time once, and described by the full time once (QA: it was announced three times)', () => {
    renderThemed(<LocalTime value="2026-10-06T04:41:00.000Z" />)
    const time = screen.getByText('2026-10-06 04:41')
    // Named by the visible time (a focusable <time> takes no name from its content in Edge, QA T015), described by the
    // full time once.
    expect(time).toHaveAccessibleName('2026-10-06 04:41')
    expect(time).not.toHaveAttribute('data-full')
    expect(time).toHaveAccessibleDescription(expect.stringMatching(/^[^\n]*October 6, 2026.*4:41:00.*UTC$/))
    expect(time).not.toHaveAttribute('title')
    // The full text is only a description: hidden from the reading order, so it isn't read a second time.
    const description = document.getElementById(time.getAttribute('aria-describedby') ?? '')
    expect(description).toHaveAttribute('hidden')
  })

  it('shows the full time in a tooltip on keyboard focus, outside the scrolling table so it is not clipped (QA)', async () => {
    renderThemed(<InTable value="2026-10-06T04:41:00.000Z" />)
    await userEvent.tab()
    await userEvent.tab()
    expect(screen.getByText('2026-10-06 04:41')).toHaveFocus()
    const tooltip = await screen.findByRole('tooltip')
    expect(tooltip).toHaveTextContent(/October 6, 2026.*UTC/)
    expect(within(screen.getByTestId('scroller')).queryByRole('tooltip')).not.toBeInTheDocument()
  })

  it('shows an unparseable value as it came, not focusable and without a tooltip', () => {
    renderThemed(<LocalTime value="soon" />)
    const time = screen.getByText('soon')
    expect(time).not.toHaveAttribute('tabindex')
    expect(time).not.toHaveAttribute('aria-describedby')
  })
})
