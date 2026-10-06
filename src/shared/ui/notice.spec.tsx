import { render, screen } from '@testing-library/react'

import { Notice } from './notice'

describe('Notice (spec 004, T027)', () => {
  it('shows a notice in an outlined box in the tone color, with the role it is given', () => {
    render(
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
    expect(screen.getByRole('alert')).toHaveClass('MuiPaper-outlined')
    expect(screen.getByRole('note')).toHaveTextContent('Not configured')
  })
})
