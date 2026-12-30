import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { renderThemed } from '@/test/style'

import { PagerButton } from './pager-button'

describe('PagerButton (Git Issue 62, slice 2)', () => {
  it('goes to the page it names', async () => {
    const onClick = jest.fn()
    renderThemed(<PagerButton label="Next" disabled={false} onClick={onClick} />)
    const next = screen.getByRole('button', { name: 'Next' })
    expect(next).not.toHaveAttribute('aria-disabled')
    await userEvent.click(next)
    expect(onClick).toHaveBeenCalledTimes(1)
  })

  it('does nothing at the end of the list and keeps the focus', async () => {
    const onClick = jest.fn()
    renderThemed(<PagerButton label="Next" disabled onClick={onClick} />)
    const next = screen.getByRole('button', { name: 'Next' })
    expect(next).toHaveAttribute('aria-disabled', 'true')
    await userEvent.click(next)
    expect(next).toHaveFocus()
    expect(onClick).not.toHaveBeenCalled()
  })
})
