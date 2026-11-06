import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'jest-axe'

import { renderThemed, resolvedStyle } from '@/test/style'

import { StatusChip } from './status-chip'
import { STATUS_TONES } from './status-tones'

describe('StatusChip (spec 015, US1 scenario 3 and 6)', () => {
  it.each(STATUS_TONES)('the %s tone takes its background and label colour from the theme', (tone) => {
    renderThemed(<StatusChip tone={tone}>Label</StatusChip>)
    const chip = screen.getByText('Label').parentElement as HTMLElement
    expect(resolvedStyle(chip, 'background-color')).toBe(`var(--mui-palette-status-${tone}-bg)`)
    expect(resolvedStyle(chip, 'color')).toBe(`var(--mui-palette-status-${tone}-fg)`)
  })

  it('is a pill', () => {
    renderThemed(<StatusChip tone="green">Production</StatusChip>)
    expect(getComputedStyle(screen.getByText('Production').parentElement as HTMLElement).borderRadius).toBe('999px')
  })

  it('shows its label as text and is no button without onClick', () => {
    renderThemed(<StatusChip tone="red">Flagged</StatusChip>)
    expect(screen.getByText('Flagged')).toBeInTheDocument()
    expect(screen.queryByRole('button')).toBeNull()
  })

  it('is a native button with onClick', async () => {
    const onClick = jest.fn()
    render(
      <StatusChip tone="amber" onClick={onClick} aria-label="QA: promote">
        QA
      </StatusChip>,
    )
    const button = screen.getByRole('button', { name: 'QA: promote' })
    expect(button.tagName).toBe('BUTTON')
    await userEvent.click(button)
    expect(onClick).toHaveBeenCalledTimes(1)
  })

  it('takes aria-label only as a button (a type error on the plain chip)', () => {
    // @ts-expect-error a plain chip has no role to name
    const plain = <StatusChip tone="grey" aria-label="x">Plain</StatusChip>
    expect(plain).toBeTruthy()
  })

  it('passes a title through', () => {
    render(<StatusChip tone="blue" title="In development">Dev</StatusChip>)
    expect(screen.getByTitle('In development')).toHaveTextContent('Dev')
  })

  it('has no accessibility violations, plain or as a button', async () => {
    const { container } = render(
      <>
        <StatusChip tone="green">Production</StatusChip>
        <StatusChip tone="grey" onClick={() => undefined}>
          Not reviewed
        </StatusChip>
      </>,
    )
    expect(await axe(container)).toHaveNoViolations()
  })
})
