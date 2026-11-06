import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { renderThemed } from '@/test/style'

import { Badge } from './badge'

describe('Badge (spec 004, T006)', () => {
  it.each([
    ['success', 'green'],
    ['warning', 'amber'],
    ['destructive', 'red'],
    ['default', 'grey'],
  ] as const)('is a small label; the %s variant takes the %s status tone', (variant, tone) => {
    renderThemed(<Badge variant={variant}>production</Badge>)
    const chip = screen.getByText('production').parentElement
    if (!chip) throw new Error('no chip')
    expect(getComputedStyle(chip).color).toBe(`var(--mui-palette-status-${tone}-fg)`)
    expect(getComputedStyle(chip).backgroundColor).toBe(`var(--mui-palette-status-${tone}-bg)`)
    expect(getComputedStyle(chip).height).toBe('24px')
  })

  it('shows no variant as the grey tone', () => {
    renderThemed(<Badge>draft</Badge>)
    expect(getComputedStyle(screen.getByText('draft').parentElement as HTMLElement).color).toBe('var(--mui-palette-status-grey-fg)')
  })

  it('draws the outline variant transparent, in the text colour', () => {
    renderThemed(<Badge variant="outline">protected</Badge>)
    const chip = screen.getByText('protected').parentElement as HTMLElement
    expect(getComputedStyle(chip).color).toBe('var(--mui-palette-text-primary)')
    expect(getComputedStyle(chip).backgroundColor).toBe('rgba(0, 0, 0, 0)')
  })

  it('passes a title through', () => {
    render(<Badge title="Protected: cannot be edited">protected</Badge>)
    expect(screen.getByTitle('Protected: cannot be edited')).toHaveTextContent('protected')
  })

  it('takes aria-label only as a button (a type error on the plain badge)', () => {
    // @ts-expect-error a plain badge has no role to name
    const plain = <Badge aria-label="x">Plain</Badge>
    expect(plain).toBeTruthy()
  })

  it('can be a native button', async () => {
    const onClick = jest.fn()
    render(
      <Badge variant="success" onClick={onClick} aria-label="production: demote">
        production
      </Badge>,
    )
    const button = screen.getByRole('button', { name: 'production: demote' })
    expect(button.tagName).toBe('BUTTON')
    await userEvent.click(button)
    expect(onClick).toHaveBeenCalledTimes(1)
  })
})
