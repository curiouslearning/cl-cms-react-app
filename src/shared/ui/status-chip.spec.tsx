import { render, screen } from '@testing-library/react'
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

  it('shows its label as text, not as a button', () => {
    renderThemed(<StatusChip tone="red">Flagged</StatusChip>)
    expect(screen.getByText('Flagged')).toBeInTheDocument()
    expect(screen.queryByRole('button')).toBeNull()
  })

  it('takes no aria-label (a type error: it has no role to name)', () => {
    // @ts-expect-error a chip has no role to name
    const plain = <StatusChip tone="grey" aria-label="x">Plain</StatusChip>
    expect(plain).toBeTruthy()
  })

  it('passes a title through', () => {
    render(<StatusChip tone="blue" title="In development">Dev</StatusChip>)
    expect(screen.getByTitle('In development')).toHaveTextContent('Dev')
  })

  it('has no accessibility violations', async () => {
    const { container } = render(<StatusChip tone="green">Production</StatusChip>)
    expect(await axe(container)).toHaveNoViolations()
  })
})
