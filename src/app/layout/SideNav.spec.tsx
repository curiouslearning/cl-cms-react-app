import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'jest-axe'

import { navItemsFor } from '@/features/auth'
import type { Role } from '@/shared/api'
import { UnsavedChangesProvider } from '@/shared/ui/unsaved-changes'
import { useUnsavedChanges } from '@/shared/ui/unsaved-changes-context'
import { renderRoute } from '@/test/render'

import { renderApp } from '../test/renderApp'
import { HEADING } from '../theme'
import { SideNavContent } from './SideNav'

const nav = () => within(screen.getByRole('navigation', { name: 'Sections' }))

async function shell(role: Role, url = '/languages') {
  const view = renderApp({ url, signedInAs: role })
  await screen.findByRole('navigation', { name: 'Sections' })
  return view
}

describe('SideNav (spec 015, US2 scenarios 1 to 4)', () => {
  it.each(['admin', 'user', 'contributor'] as const)('puts Home first for a %s, in a list with no group label (Git Issue 111)', async (role) => {
    await shell(role)
    const home = nav().getByRole('list', { name: 'Home' })
    expect(home).toHaveTextContent(/^Home$/)
    expect(nav().getAllByRole('link')[0]).toHaveAttribute('href', '/')
    // No group label is shown for Home: the only text "Home" in the menu is its link.
    expect(nav().getAllByText('Home')).toHaveLength(1)
  })

  it('marks Home current only at the root address (Git Issue 111)', async () => {
    const { unmount } = await shell('user', '/')
    expect(nav().getByRole('link', { name: 'Home' })).toHaveAttribute('aria-current', 'page')
    expect(nav().getAllByRole('link').filter((a) => a.getAttribute('aria-current') === 'page')).toHaveLength(1)
    unmount()
    await shell('user', '/languages')
    expect(nav().getByRole('link', { name: 'Home' })).not.toHaveAttribute('aria-current')
  })

  it('groups a user\'s links under the group labels and collapses "Advanced"', async () => {
    await shell('user')
    expect(nav().getByRole('list', { name: 'Language library' })).toHaveTextContent('LanguagesLibraryUI textReview assignments')
    expect(nav().getByRole('list', { name: 'Games' })).toHaveTextContent('Activity libraryGame libraryContent versionsUpload content')
    expect(nav().getByRole('list', { name: 'Release' })).toHaveTextContent('ManifestsGroupsPublish')
    const advanced = nav().getByRole('button', { name: 'Advanced' })
    expect(advanced).toHaveAttribute('aria-expanded', 'false')
    expect(nav().queryByRole('link', { name: 'MCP & developer tools' })).not.toBeInTheDocument()
  })

  it('shows a group label as text, and no Review group or link to an unbuilt screen', async () => {
    await shell('user')
    expect(nav().getByText('Language library')).toBeVisible()
    expect(nav().queryByText('Review')).not.toBeInTheDocument()
    const hrefs = nav().queryAllByRole('link').map((a) => a.getAttribute('href'))
    expect(hrefs).toEqual(['/', '/languages', '/library', '/ui-text', '/review-assignments', '/activity-library', '/apps', '/inventory', '/upload', '/manifests', '/groups', '/publish'])
  })

  it.each(['admin', 'user', 'contributor'] as const)('shows exactly the links navItemsFor gives a %s (Advanced opened)', async (role) => {
    await shell(role)
    await userEvent.click(nav().getByRole('button', { name: 'Advanced' }))
    const shown = nav().getAllByRole('link').map((a) => a.textContent)
    expect(shown.sort()).toEqual(navItemsFor({ role, canUseReviewAssignments: true }).map((item) => item.label).sort())
  })

  it.each(['admin', 'user', 'contributor'] as const)('gives every link a decorative icon, none a blank space, signed in as %s (Git Issue 150, US5)', async (role) => {
    await shell(role)
    await userEvent.click(nav().getByRole('button', { name: 'Advanced' }))
    const blank = nav()
      .getAllByRole('link')
      .filter((a) => a.querySelector('svg[aria-hidden="true"]') === null)
      .map((a) => a.textContent)
    expect(blank).toEqual([])
  })

  it('draws UI text with the text-fields icon and Activity library with the extension (puzzle piece) icon (Git Issue 150, US5)', async () => {
    await shell('user')
    expect(within(nav().getByRole('link', { name: 'UI text' })).getByTestId('TextFieldsOutlinedIcon')).toBeInTheDocument()
    expect(within(nav().getByRole('link', { name: 'Activity library' })).getByTestId('ExtensionOutlinedIcon')).toBeInTheDocument()
  })

  it('shows Users under Advanced to an admin only', async () => {
    const { unmount } = await shell('admin')
    await userEvent.click(nav().getByRole('button', { name: 'Advanced' }))
    expect(nav().getByRole('list', { name: 'Advanced' })).toHaveTextContent('MCP & developer toolsUsersAudit log')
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

  it('gives the current item a non-colour cue: a 3px magenta bar on the left and bold text', async () => {
    await shell('user', '/library')
    const link = nav().getByRole('link', { name: 'Library' })
    expect(link).toHaveAttribute('aria-current', 'page')
    expect(getComputedStyle(link).boxShadow).toBe('inset 3px 0 0 var(--mui-palette-primary-main)')
    expect(getComputedStyle(link).fontWeight).toBe('700')
    const other = nav().getByRole('link', { name: 'Languages' })
    expect(getComputedStyle(other).boxShadow).toBe('')
    expect(getComputedStyle(other).fontWeight).toBe('500')
  })

  it('draws the current item on the selected tint (magenta-50) with magenta text and icon (spec 112, US3)', async () => {
    await shell('user', '/library')
    const link = nav().getByRole('link', { name: 'Library' })
    expect(getComputedStyle(link).backgroundColor).toBe('var(--mui-palette-selectedRow)')
    expect(getComputedStyle(link).color).toBe('var(--mui-palette-primary-main)')
    expect(getComputedStyle(link.querySelector('svg') as Element).color).toBe('var(--mui-palette-primary-main)')
    expect(link.querySelector('svg')).toHaveAttribute('aria-hidden', 'true')
    const other = nav().getByRole('link', { name: 'Languages' })
    expect(getComputedStyle(other).color).toBe('var(--mui-palette-text-primary)')
    expect(getComputedStyle(other.querySelector('svg') as Element).color).toBe('var(--mui-palette-text-secondary)')
  })

  it('is a white panel with a right border, as the canvas\'s menu (spec 112, US3)', async () => {
    await shell('user')
    const content = screen.getByRole('navigation', { name: 'Sections' }).parentElement as HTMLElement
    expect(getComputedStyle(content).backgroundColor).toBe('var(--mui-palette-background-paper)')
    expect(getComputedStyle(content).color).toBe('var(--mui-palette-text-primary)')
    const panel = content.parentElement as HTMLElement
    expect(getComputedStyle(panel).borderRightWidth).toBe('1px')
    expect(getComputedStyle(panel).borderRightStyle).toBe('solid')
  })

  it('labels the groups in the heading face, in capitals and the secondary text colour', async () => {
    await shell('user')
    const label = nav().getByText('Language library')
    expect(getComputedStyle(label).fontFamily).toBe(HEADING)
    expect(getComputedStyle(label).textTransform).toBe('uppercase')
    expect(getComputedStyle(label).color).toBe('var(--mui-palette-text-secondary)')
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

  it('shows the brand block as text: the name in the heading face and magenta, then "Content Management"', async () => {
    await shell('user')
    const name = screen.getByText('Curious Learning')
    expect(getComputedStyle(name).fontFamily).toBe(HEADING)
    expect(getComputedStyle(name).color).toBe('var(--mui-palette-primary-main)')
    const eyebrow = screen.getByText('Content Management')
    expect(getComputedStyle(eyebrow).textTransform).toBe('uppercase')
    expect(getComputedStyle(eyebrow).color).toBe('var(--mui-palette-text-secondary)')
    // No orange tile with a book icon any more.
    expect(name.parentElement?.querySelector('svg')).toBeNull()
  })

  it('has no accessibility violations, with "Advanced" open and closed', async () => {
    const { container } = await shell('admin')
    expect(await axe(container)).toHaveNoViolations()
    await userEvent.click(nav().getByRole('button', { name: 'Advanced' }))
    expect(await axe(container)).toHaveNoViolations()
  })
})

function UnsavedPage() {
  useUnsavedChanges(true, 'Your edits to the schema are not saved.')
  return <h1>Edit schema</h1>
}

function renderWithUnsavedEdits() {
  return renderRoute(
    <UnsavedChangesProvider>
      <SideNavContent />
      <UnsavedPage />
    </UnsavedChangesProvider>,
    { path: '/apps/ftm/schema', role: 'admin' },
  )
}

describe('SideNav with unsaved edits (spec 077, US2)', () => {
  beforeEach(() => window.history.replaceState(null, '', '/'))

  it('asks "Discard your changes?" before another section opens, and Cancel stays with the edits', async () => {
    const { router } = renderWithUnsavedEdits()
    await userEvent.click(await screen.findByRole('link', { name: 'Languages' }))
    const dialog = await screen.findByRole('alertdialog', { name: 'Discard your changes?' })
    expect(dialog).toHaveTextContent('Your edits to the schema are not saved.')
    expect(within(dialog).getByRole('button', { name: 'Discard' })).toBeInTheDocument()
    await userEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())
    expect(router.state.location.pathname).toBe('/apps/ftm/schema')
    expect(screen.getByRole('heading', { name: 'Edit schema' })).toBeInTheDocument()
  })

  it('opens the chosen section when the person discards', async () => {
    const { router } = renderWithUnsavedEdits()
    await userEvent.click(await screen.findByRole('link', { name: 'Languages' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Discard' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/languages'))
  })

  it.each([
    ['a Ctrl-click', { ctrlKey: true }],
    ['a Cmd-click', { metaKey: true }],
    ['a Shift-click', { shiftKey: true }],
    ['an Alt-click', { altKey: true }],
    ['a middle click', { button: 1 }],
  ])('leaves %s to the browser (a new tab or window): no question, nothing intercepted', async (_, init) => {
    const { router } = renderWithUnsavedEdits()
    const link = await screen.findByRole('link', { name: 'Languages' })
    // Seen after React's handlers; then cancelled, as jsdom cannot open a new tab.
    let prevented: boolean | undefined
    const record = (event: Event) => {
      prevented = event.defaultPrevented
      event.preventDefault()
    }
    window.addEventListener('click', record)
    try {
      fireEvent.click(link, init)
    } finally {
      window.removeEventListener('click', record)
    }
    expect(prevented).toBe(false)
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/apps/ftm/schema')
  })

  it('opens another section at once when nothing is unsaved', async () => {
    const { router } = renderRoute(
      <UnsavedChangesProvider>
        <SideNavContent />
      </UnsavedChangesProvider>,
      { path: '/apps/ftm/schema', role: 'admin' },
    )
    await userEvent.click(await screen.findByRole('link', { name: 'Languages' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/languages'))
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
  })
})
