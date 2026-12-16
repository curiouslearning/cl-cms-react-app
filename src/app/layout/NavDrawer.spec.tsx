import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'jest-axe'

import { renderApp } from '../test/renderApp'

async function shell(url = '/inventory') {
  const view = renderApp({ url, signedInAs: 'user' })
  await screen.findByRole('heading', { level: 1 })
  return view
}

const menuButton = () => screen.getByRole('button', { name: 'Open navigation' })

describe('narrow screens: the navigation drawer (spec 015, US2 scenarios 8 and 9)', () => {
  it('has a menu button, collapsed, and no drawer until it is used', async () => {
    await shell()
    expect(menuButton()).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getAllByRole('navigation', { name: 'Sections' })).toHaveLength(1)
  })

  it('hides the menu button from md up and the permanent sidebar below it (rules in the emitted CSS)', async () => {
    await shell()
    const css = Array.from(document.styleSheets)
      .flatMap((sheet) => Array.from(sheet.cssRules))
      .map((rule) => rule.cssText)
      .join('\n')
    expect(css).toMatch(/@media \(min-width:\s*900px\)\s*\{[^}]*display: none/)
    expect(css).toMatch(/@media \(max-width:\s*899\.95px\)\s*\{[^}]*display: none/)
  })

  it('has a menu button that controls the drawer dialog', async () => {
    await shell()
    expect(menuButton()).toHaveAttribute('aria-controls', 'app-nav-drawer')
    await userEvent.click(menuButton())
    expect(await screen.findByRole('dialog', { name: 'Navigation menu' })).toHaveAttribute('id', 'app-nav-drawer')
  })

  it('opens a modal drawer with the navigation, and moves focus into it', async () => {
    await shell()
    await userEvent.click(menuButton())
    const drawer = await screen.findByRole('dialog', { name: 'Navigation menu' })
    // The page behind a modal is aria-hidden, so the button is only found with `hidden`.
    expect(screen.getByRole('button', { name: 'Open navigation', hidden: true })).toHaveAttribute('aria-expanded', 'true')
    expect(within(drawer).getByRole('navigation', { name: 'Sections' })).toBeInTheDocument()
    expect(within(drawer).getByRole('region', { name: 'Account' })).toBeInTheDocument()
    expect(drawer).toContainElement(document.activeElement as HTMLElement)
  })

  it('is the light menu of the design, on paper (spec 112, US3)', async () => {
    await shell()
    await userEvent.click(menuButton())
    // The dialog is the drawer's paper itself.
    const drawer = await screen.findByRole('dialog', { name: 'Navigation menu' })
    expect(getComputedStyle(drawer).backgroundColor).toBe('var(--mui-palette-background-paper)')
    expect(getComputedStyle(drawer).color).toBe('var(--mui-palette-text-primary)')
  })

  it('closes on Escape and returns focus to the menu button', async () => {
    await shell()
    await userEvent.click(menuButton())
    await screen.findByRole('dialog')
    await userEvent.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(menuButton()).toHaveFocus()
    expect(menuButton()).toHaveAttribute('aria-expanded', 'false')
  })

  it('opens from the keyboard (Enter) and keeps Tab inside the drawer', async () => {
    await shell()
    menuButton().focus()
    await userEvent.keyboard('{Enter}')
    const drawer = await screen.findByRole('dialog')
    for (let i = 0; i < 15; i += 1) {
      await userEvent.tab()
      expect(drawer).toContainElement(document.activeElement as HTMLElement)
    }
  })

  it('closes when a link is chosen, shows that page, and returns focus to the menu button', async () => {
    const { router } = await shell()
    await userEvent.click(menuButton())
    const drawer = await screen.findByRole('dialog')
    await userEvent.click(within(drawer).getByRole('link', { name: 'Publish' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(await screen.findByRole('heading', { level: 1, name: 'Publish' })).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/publish')
    expect(menuButton()).toHaveFocus()
  })

  it('closes when the route changes by other means', async () => {
    const { router } = await shell()
    await userEvent.click(menuButton())
    await screen.findByRole('dialog')
    await router.navigate('/publish')
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  })

  it('has no accessibility violations with the drawer open', async () => {
    await shell()
    await userEvent.click(menuButton())
    await screen.findByRole('dialog')
    expect(await axe(document.body)).toHaveNoViolations()
  })
})

describe('narrow screens: the drawer when the window widens', () => {
  type Listener = () => void
  const listeners = new Set<Listener>()
  let wide = false
  const original = window.matchMedia

  beforeEach(() => {
    wide = false
    listeners.clear()
    window.matchMedia = ((query: string) => ({
      get matches() {
        return query.includes('min-width') ? wide : false
      },
      media: query,
      onchange: null,
      addEventListener: (_: string, l: Listener) => listeners.add(l),
      removeEventListener: (_: string, l: Listener) => listeners.delete(l),
      addListener: (l: Listener) => listeners.add(l),
      removeListener: (l: Listener) => listeners.delete(l),
      dispatchEvent: () => false,
    })) as unknown as typeof window.matchMedia
  })
  afterEach(() => {
    window.matchMedia = original
  })

  it('closes when the viewport reaches md, so the app is not left aria-hidden or trapped', async () => {
    await shell()
    await userEvent.click(menuButton())
    const drawer = await screen.findByRole('dialog', { name: 'Navigation menu' })
    expect(drawer).toHaveAttribute('aria-modal', 'true')
    wide = true
    act(() => listeners.forEach((l) => l()))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    // MUI marks the app root (a child of body) aria-hidden while a modal is open.
    expect(Array.from(document.body.children).filter((el) => el.hasAttribute('aria-hidden'))).toHaveLength(0)
    expect(menuButton()).toHaveAttribute('aria-expanded', 'false')
  })
})

describe('skip link (spec 015, US2 scenario 9)', () => {
  it('is the first thing Tab reaches, reads "Skip to content", and moves focus to main', async () => {
    await shell()
    await userEvent.tab()
    const skip = screen.getByRole('link', { name: 'Skip to content' })
    expect(skip).toHaveFocus()
    expect(skip).toHaveAttribute('href', '#main-content')
    await userEvent.keyboard('{Enter}')
    expect(screen.getByRole('main')).toHaveFocus()
  })

  it('is hidden off screen until it has focus', async () => {
    await shell()
    const skip = screen.getByRole('link', { name: 'Skip to content' })
    expect(getComputedStyle(skip).left).toBe('-9999px')
    skip.focus()
    document.body.setAttribute('data-probe', '1') // jsdom caches computed styles until the DOM changes
    expect(getComputedStyle(skip).left).toBe('12px')
  })
})
