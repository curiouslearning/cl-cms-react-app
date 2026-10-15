import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { renderThemed } from '@/test/style'

import { Badge } from './badge'

describe('Badge (spec 004, T006)', () => {
  it.each([
    ['success', 'var(--mui-palette-success-main)'],
    ['warning', 'var(--mui-palette-warning-main)'],
    ['destructive', 'var(--mui-palette-error-main)'],
    ['outline', 'var(--mui-palette-text-primary)'],
  ] as const)('is a small label; the %s variant reads in %s on a clear background', (variant, color) => {
    renderThemed(<Badge variant={variant}>production</Badge>)
    const chip = screen.getByText('production').parentElement
    if (!chip) throw new Error('no chip')
    expect(getComputedStyle(chip).color).toBe(color)
    expect(getComputedStyle(chip).backgroundColor).toBe('rgba(0, 0, 0, 0)')
    expect(getComputedStyle(chip).height).toBe('24px')
  })

  it('passes a title through', () => {
    render(<Badge title="Protected: cannot be edited">protected</Badge>)
    expect(screen.getByTitle('Protected: cannot be edited')).toHaveTextContent('protected')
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
