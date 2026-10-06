import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Link } from 'react-router'

import { Button } from './button'

describe('Button (spec 004, T005)', () => {
  it('is an MUI button: contained by default, labels as written', async () => {
    const onClick = jest.fn()
    render(<Button onClick={onClick}>Save changes</Button>)
    const button = screen.getByRole('button', { name: 'Save changes' })
    expect(button).toHaveClass('MuiButton-root', 'MuiButton-contained')
    await userEvent.click(button)
    expect(onClick).toHaveBeenCalledTimes(1)
  })

  it.each([
    ['destructive', 'MuiButton-colorError'],
    ['success', 'MuiButton-colorSuccess'],
    ['outline', 'MuiButton-outlined'],
    ['ghost', 'MuiButton-text'],
    ['link', 'MuiButton-text'],
  ] as const)('maps the %s variant to MUI (%s)', (variant, cls) => {
    render(<Button variant={variant}>Go</Button>)
    expect(screen.getByRole('button', { name: 'Go' })).toHaveClass(cls)
  })

  it('maps the small size to MUI small', () => {
    render(<Button size="sm">Go</Button>)
    expect(screen.getByRole('button', { name: 'Go' })).toHaveClass('MuiButton-sizeSmall')
  })

  it('renders its child as the button with asChild (a router link here)', () => {
    render(
      <MemoryRouter>
        <Button asChild variant="outline">
          <Link to="/languages/new">Add language</Link>
        </Button>
      </MemoryRouter>,
    )
    const link = screen.getByRole('link', { name: 'Add language' })
    expect(link).toHaveAttribute('href', '/languages/new')
    expect(link).toHaveClass('MuiButton-root', 'MuiButton-outlined')
  })

  it('stays focusable when aria-disabled, unlike disabled', () => {
    render(
      <>
        <Button aria-disabled>Busy</Button>
        <Button disabled>Off</Button>
      </>,
    )
    const busy = screen.getByRole('button', { name: 'Busy' })
    busy.focus()
    expect(busy).toHaveFocus()
    expect(busy).toHaveAttribute('aria-disabled', 'true')
    expect(screen.getByRole('button', { name: 'Off' })).toBeDisabled()
  })

  it('keeps the submit type in forms', () => {
    render(
      <form>
        <Button type="submit">Send</Button>
      </form>,
    )
    expect(screen.getByRole('button', { name: 'Send' })).toHaveAttribute('type', 'submit')
  })
})
