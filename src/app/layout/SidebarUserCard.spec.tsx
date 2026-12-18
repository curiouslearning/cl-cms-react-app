import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'jest-axe'

import type { SessionUser } from '@/shared/api'
import { renderThemed } from '@/test/style'

import { SidebarUserCard } from './SidebarUserCard'

const ada: SessionUser = { email: 'ada@curiouslearning.org', name: 'Ada Lovelace', picture: null, role: 'admin' }

describe('SidebarUserCard (spec 015, US2 scenario 6)', () => {
  it('shows the name, the role and the initials when there is no picture', () => {
    renderThemed(<SidebarUserCard user={ada} onSignOut={() => undefined} signingOut={false} />)
    expect(screen.getByText('Ada Lovelace')).toBeInTheDocument()
    expect(screen.getByText('Admin')).toBeInTheDocument()
    expect(screen.getByText('AL')).toBeInTheDocument()
  })

  it('shows the email when there is no name, with initials from it', () => {
    renderThemed(<SidebarUserCard user={{ ...ada, name: null }} onSignOut={() => undefined} signingOut={false} />)
    expect(screen.getByText('ada@curiouslearning.org')).toBeInTheDocument()
    expect(screen.getByText('A')).toBeInTheDocument()
  })

  it('takes the first letter of a word whole, even outside the basic plane', () => {
    renderThemed(<SidebarUserCard user={{ ...ada, name: '𝒜da Lovelace' }} onSignOut={() => undefined} signingOut={false} />)
    expect(screen.getByText('𝒜L')).toBeInTheDocument()
  })

  it('shows the picture, decorative, when there is one', () => {
    const { container } = renderThemed(
      <SidebarUserCard user={{ ...ada, picture: 'https://example.org/ada.png' }} onSignOut={() => undefined} signingOut={false} />,
    )
    const img = container.querySelector('img')
    expect(img).toHaveAttribute('src', 'https://example.org/ada.png')
    expect(img).toHaveAttribute('alt', '')
    expect(img).toHaveAttribute('referrerpolicy', 'no-referrer')
    expect(screen.queryByText('AL')).not.toBeInTheDocument()
  })

  it('has a Sign out button that calls onSignOut', async () => {
    const onSignOut = jest.fn()
    renderThemed(<SidebarUserCard user={ada} onSignOut={onSignOut} signingOut={false} />)
    await userEvent.click(screen.getByRole('button', { name: 'Sign out' }))
    expect(onSignOut).toHaveBeenCalledTimes(1)
  })

  it('keeps the button focusable but marks it aria-disabled while signing out', () => {
    renderThemed(<SidebarUserCard user={ada} onSignOut={() => undefined} signingOut />)
    const button = screen.getByRole('button', { name: 'Sign out' })
    expect(button).toHaveAttribute('aria-disabled', 'true')
    expect(button).not.toBeDisabled()
  })

  it('sits on the page colour, as the canvas (spec 112, US3)', () => {
    renderThemed(<SidebarUserCard user={ada} onSignOut={() => undefined} signingOut={false} />)
    const card = screen.getByText('Ada Lovelace').parentElement?.parentElement?.parentElement as HTMLElement
    expect(getComputedStyle(card).backgroundColor).toBe('var(--mui-palette-background-default)')
  })

  it('draws the initials on a magenta circle and "Sign out" as an outlined magenta control', () => {
    renderThemed(<SidebarUserCard user={ada} onSignOut={() => undefined} signingOut={false} />)
    const avatar = screen.getByText('AL')
    expect(getComputedStyle(avatar).backgroundColor).toBe('var(--mui-palette-primary-main)')
    expect(getComputedStyle(avatar).color).toBe('var(--mui-palette-primary-contrastText)')
    const button = getComputedStyle(screen.getByRole('button', { name: 'Sign out' }))
    expect(button.color).toBe('var(--mui-palette-primary-main)')
    expect(button.backgroundColor).toBe('var(--mui-palette-background-paper)')
    expect(button.borderWidth).toBe('1px')
    expect(button.borderStyle).toBe('solid')
    expect(button.borderColor).toBe('var(--mui-palette-outline)')
  })

  it('truncates a very long name with an ellipsis and keeps the full text in its title', () => {
    const long = 'a-very-long-address-that-would-not-fit-in-the-sidebar@curiouslearning.org'
    renderThemed(<SidebarUserCard user={{ ...ada, name: null, email: long }} onSignOut={() => undefined} signingOut={false} />)
    const name = screen.getByText(long)
    expect(name).toHaveAttribute('title', long)
    expect(getComputedStyle(name).textOverflow).toBe('ellipsis')
    expect(getComputedStyle(name).whiteSpace).toBe('nowrap')
  })

  it('has no accessibility violations', async () => {
    const { container } = renderThemed(<SidebarUserCard user={ada} onSignOut={() => undefined} signingOut={false} />)
    expect(await axe(container)).toHaveNoViolations()
  })
})
