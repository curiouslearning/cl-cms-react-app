import { screen } from '@testing-library/react'

import { renderThemed } from '@/test/style'

import { Notice } from './notice'

describe('Notice (spec 004, T027)', () => {
  it('shows a notice on the paper surface in the tone color, with the role it is given', () => {
    renderThemed(
      <>
        <Notice tone="error" role="alert">
          Network down
        </Notice>
        <Notice tone="info" role="note">
          Not configured
        </Notice>
      </>,
    )
    expect(screen.getByRole('alert')).toHaveTextContent('Network down')
    expect(getComputedStyle(screen.getByRole('alert')).color).toBe('var(--mui-palette-error-main)')
    expect(getComputedStyle(screen.getByRole('alert')).backgroundColor).toBe('var(--mui-palette-background-paper)')
    expect(getComputedStyle(screen.getByRole('note')).color).toBe('var(--mui-palette-text-primary)')
    expect(screen.getByRole('note')).toHaveTextContent('Not configured')
  })
})
