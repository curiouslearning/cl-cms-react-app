import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'jest-axe'

import { navItemsFor } from '@/features/auth'
import type { Role } from '@/shared/api'

import { renderApp } from '../test/renderApp'

const nav = () => within(screen.getByRole('navigation', { name: 'Sections' }))

async function shell(role: Role, url = '/languages') {
  const view = renderApp({ url, signedInAs: role })
  await screen.findByRole('navigation', { name: 'Sections' })
  return view
}

describe('SideNav (spec 015, US2 scenarios 1 to 4)', () => {
  it('groups a user\'s links under the group labels and collapses "Advanced"', async () => {
    await shell('user')
    expect(nav().getByRole('list', { name: 'Language library' })).toHaveTextContent('LanguagesLibraryUI text')
    expect(nav().getByRole('list', { name: 'Games' })).toHaveTextContent('Activity libraryGame libraryContent versionsUpload content')
    expect(nav().getByRole('list', { name: 'Release' })).toHaveTextContent('Publish')
    const advanced = nav().getByRole('button', { name: 'Advanced' })
    expect(advanced).toHaveAttribute('aria-expanded', 'false')
    expect(nav().queryByRole('link', { name: 'MCP & developer tools' })).not.toBeInTheDocument()
  })

  it('shows a group label as text, and no Review group or link to an unbuilt screen', async () => {
    await shell('user')
    expect(nav().getByText('Language library')).toBeVisible()
    expect(nav().queryByText('Review')).not.toBeInTheDocument()
    const hrefs = nav().queryAllByRole('link').map((a) => a.getAttribute('href'))
    expect(hrefs).toEqual(['/languages', '/library', '/ui-text', '/activity-library', '/apps', '/inventory', '/upload', '/publish'])
  })

  it.each(['admin', 'user', 'contributor'] as const)('shows exactly the links navItemsFor gives a %s (Advanced opened)', async (role) => {
    await shell(role)
    await userEvent.click(nav().getByRole('button', { name: 'Advanced' }))
    const shown = nav().getAllByRole('link').map((a) => a.textContent)
    expect(shown.sort()).toEqual(navItemsFor(role).map((item) => item.label).sort())
  })

  it('shows Users under Advanced to an admin only', async () => {
    const { unmount } = await shell('admin')
    await userEvent.click(nav().getByRole('button', { name: 'Advanced' }))
    expect(nav().getByRole('list', { name: 'Advanced' })).toHaveTextContent('MCP & developer toolsUsers')
    unmount()
    await shell('user')
    await userEvent.click(nav().getByRole('button', { name: 'Advanced' }))
    expect(nav().queryByRole('link', { name: 'Users' })).not.toBeInTheDocument()
  })

  it('opens "Advanced" and marks the current item when the page is inside it', async () => {
    await shell('admin', '/tokens')
    expect(nav().getByRole('button', { name: 'Advanced' })).toHaveAttribute('aria-expanded', 'true')
    expect(nav().getByRole('link', { name: 'MCP & developer tools' })).toHaveAttribute('aria-current', 'page')
    expect(nav().getByRole('link', { name: 'Users' })).not.toHaveAttribute('aria-current')
  })

  it('marks one current item, on the section of a nested page too', async () => {
    await shell('user', '/apps/40000000-0000-4000-8000-000000000001/edit')
    const current = nav().getAllByRole('link').filter((a) => a.getAttribute('aria-current') === 'page')
    expect(current.map((a) => a.textContent)).toEqual(['Game library'])
  })

  it('gives the current item a non-colour cue: a 3px accent bar on the left and bold text', async () => {
    await shell('user', '/library')
    const link = nav().getByRole('link', { name: 'Library' })
    expect(link).toHaveAttribute('aria-current', 'page')
    expect(getComputedStyle(link).boxShadow).toBe('inset 3px 0 0 var(--mui-palette-sidebar-accent)')
    expect(getComputedStyle(link).fontWeight).toBe('700')
    const other = nav().getByRole('link', { name: 'Languages' })
    expect(getComputedStyle(other).boxShadow).toBe('')
    expect(getComputedStyle(other).fontWeight).toBe('500')
  })

  it('draws the current item on the active tint with the accent icon', async () => {
    await shell('user', '/library')
    const link = nav().getByRole('link', { name: 'Library' })
    expect(getComputedStyle(link).backgroundColor).toBe('var(--mui-palette-sidebar-active)')
    expect(getComputedStyle(link.querySelector('svg') as Element).color).toBe('var(--mui-palette-sidebar-accent)')
    expect(link.querySelector('svg')).toHaveAttribute('aria-hidden', 'true')
  })

  it('opens "Advanced" from the keyboard (Enter, then Space) and reaches its items with Tab', async () => {
    await shell('user')
    const advanced = nav().getByRole('button', { name: 'Advanced' })
    advanced.focus()
    await userEvent.keyboard('{Enter}')
    expect(advanced).toHaveAttribute('aria-expanded', 'true')
    expect(advanced).toHaveAttribute('aria-controls')
    await userEvent.tab()
    expect(nav().getByRole('link', { name: 'MCP & developer tools' })).toHaveFocus()
    advanced.focus()
    await userEvent.keyboard(' ')
    expect(advanced).toHaveAttribute('aria-expanded', 'false')
  })

  it('opens "Advanced" when I arrive on a page inside it', async () => {
    const { router } = await shell('admin')
    expect(nav().getByRole('button', { name: 'Advanced' })).toHaveAttribute('aria-expanded', 'false')
    await router.navigate('/users')
    expect(nav().getByRole('button', { name: 'Advanced' })).toHaveAttribute('aria-expanded', 'true')
  })

  it('shows the brand block', async () => {
    await shell('user')
    expect(screen.getByText('Curious Learning')).toBeInTheDocument()
    expect(screen.getByText('Content Management')).toBeInTheDocument()
  })

  it('has no accessibility violations, with "Advanced" open and closed', async () => {
    const { container } = await shell('admin')
    expect(await axe(container)).toHaveNoViolations()
    await userEvent.click(nav().getByRole('button', { name: 'Advanced' }))
    expect(await axe(container)).toHaveNoViolations()
  })
})
