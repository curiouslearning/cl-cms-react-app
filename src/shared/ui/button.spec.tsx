import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Link } from 'react-router'

import { renderThemed, resolvedStyle } from '@/test/style'

import { Button } from './button'

/** The look a person sees: fill, text color and underline, read from the computed style (not MUI class names). */
const look = (element: Element) => ({
  fill: resolvedStyle(element, 'background-color'),
  text: resolvedStyle(element, 'color'),
  underline: getComputedStyle(element).textDecoration,
})

describe('Button (spec 004, T005)', () => {
  it('is filled in the primary color by default, labels as written, and clicks', async () => {
    const onClick = jest.fn()
    renderThemed(<Button onClick={onClick}>Save changes</Button>)
    const button = screen.getByRole('button', { name: 'Save changes' })
    expect(look(button).fill).toBe('var(--mui-palette-primary-main)')
    expect(look(button).text).toBe('var(--mui-palette-primary-contrastText)')
    expect(getComputedStyle(button).textTransform).toBe('none')
    await userEvent.click(button)
    expect(onClick).toHaveBeenCalledTimes(1)
  })

  it.each([
    ['destructive', 'var(--mui-palette-error-main)'],
    ['success', 'var(--mui-palette-success-main)'],
  ] as const)('fills the %s variant with %s', (variant, fill) => {
    renderThemed(<Button variant={variant}>Go</Button>)
    expect(look(screen.getByRole('button', { name: 'Go' })).fill).toBe(fill)
  })

  it.each([
    ['outline', 'none'],
    ['ghost', 'none'],
    ['link', 'underline'],
  ] as const)('draws the %s variant unfilled, in primary text (underline: %s)', (variant, underline) => {
    renderThemed(<Button variant={variant}>Go</Button>)
    const button = look(screen.getByRole('button', { name: 'Go' }))
    expect(button.fill).not.toBe('var(--mui-palette-primary-main)')
    expect(button.text).toBe('var(--mui-palette-primary-main)')
    expect(button.underline).toBe(underline)
  })

  it('makes the small size smaller', () => {
    renderThemed(
      <>
        <Button size="sm">Small</Button>
        <Button>Regular</Button>
      </>,
    )
    expect(getComputedStyle(screen.getByRole('button', { name: 'Small' })).fontSize).toBe('0.8125rem')
    expect(getComputedStyle(screen.getByRole('button', { name: 'Regular' })).fontSize).toBe('0.875rem')
  })

  it('renders its child as the button with asChild (a router link here)', () => {
    renderThemed(
      <MemoryRouter>
        <Button asChild variant="outline">
          <Link to="/languages/new">Add language</Link>
        </Button>
      </MemoryRouter>,
    )
    const link = screen.getByRole('link', { name: 'Add language' })
    expect(link).toHaveAttribute('href', '/languages/new')
    expect(look(link).text).toBe('var(--mui-palette-primary-main)')
    expect(look(link).underline).toBe('none')
  })

  it('stays focusable when aria-disabled, unlike disabled', () => {
    renderThemed(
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

  it('looks busy, not disabled, while aria-disabled: dimmed, default cursor, text colour kept', () => {
    renderThemed(
      <>
        <Button aria-disabled>Busy</Button>
        <Button>Ready</Button>
      </>,
    )
    const busy = screen.getByRole('button', { name: 'Busy' })
    const ready = screen.getByRole('button', { name: 'Ready' })
    expect(resolvedStyle(busy, 'opacity')).toBe('0.7')
    expect(resolvedStyle(busy, 'cursor')).toBe('default')
    expect(resolvedStyle(ready, 'opacity')).not.toBe('0.7')
    expect(resolvedStyle(busy, 'color')).toBe(resolvedStyle(ready, 'color'))
  })

  it('keeps the submit type in forms', () => {
    renderThemed(
      <form>
        <Button type="submit">Send</Button>
      </form>,
    )
    expect(screen.getByRole('button', { name: 'Send' })).toHaveAttribute('type', 'submit')
  })
})
