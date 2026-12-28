import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import type { Role } from '@/shared/api'

import { renderApp } from './test/renderApp'

/**
 * A visible focus indicator on every keyboard stop (spec 004 US3 scenario 4, FR-006; WCAG 2.4.7). Tabs through real
 * pages and reads the *computed* style of whatever has focus, so a rule that exists but loses the cascade (MUI's
 * `outline: 0` on ButtonBase, QA finding MUI-1) fails here. Limits of jsdom, which the test works within:
 * - it orders the cascade by rule position only (no specificity). The MUI bug was a tie in specificity decided by
 *   order, which jsdom reproduces; a fix that relies on higher specificity alone would need a browser check;
 * - it caches computed styles until the DOM changes, and a focus change alone doesn't invalidate the cache, so the
 *   test touches an attribute before reading styles;
 * - it does not paint, so the ring's color contrast (≥ 3:1) is checked on the theme in `theme.spec.tsx`.
 */

const RING = /^2px solid var\(--mui-palette-primary-main\)/
/**
 * The focus ring of the focused element: its own outline, or that of its wrapper (MUI draws it around text fields,
 * selects, checkboxes and radios, whose native control sits inside).
 */
function focusRing(element: HTMLElement): string {
  const carriers = [element, element.parentElement].filter((e): e is HTMLElement => e !== null)
  return carriers.map((e) => getComputedStyle(e).outline).find((o) => RING.test(o)) ?? getComputedStyle(element).outline
}

function describe_(element: Element): string {
  return `<${element.tagName.toLowerCase()}> "${element.getAttribute('aria-label') ?? element.textContent?.trim().slice(0, 40) ?? ''}"`
}

const PAGES: readonly (readonly [url: string, role: Role, title: string])[] = [
  ['/languages', 'admin', 'Languages'],
  ['/inventory', 'user', 'Content versions'],
  ['/publish', 'user', 'Publish'],
  ['/tokens', 'user', 'MCP & developer tools'],
  ['/users', 'admin', 'Users'],
  ['/audit-log', 'admin', 'Audit log'],
  // Spec 076: the language library, UI text, game library and upload pages too.
  ['/library', 'user', 'Language library'],
  ['/ui-text', 'admin', 'UI text'],
  ['/apps', 'admin', 'Game library'],
  ['/upload', 'user', 'Upload content'],
]

describe('visible focus on every keyboard stop (US3 scenario 4)', () => {
  it.each(PAGES)('%s as %s', async (url, role, title) => {
    const user = userEvent.setup()
    renderApp({ url, signedInAs: role })
    await screen.findByRole('heading', { level: 1, name: title })
    await waitFor(() => expect(screen.queryByText(/^Loading/)).not.toBeInTheDocument())

    // Start from the top of the page, as a keyboard user arriving on it does.
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
    const missing: string[] = []
    const seen = new Set<Element>()
    for (let presses = 0; presses < 120; presses += 1) {
      await user.tab()
      const focused = document.activeElement
      if (!(focused instanceof HTMLElement) || focused === document.body || seen.has(focused)) break
      seen.add(focused)
      document.body.setAttribute('data-focus-probe', String(presses)) // invalidates jsdom's computed-style cache
      // One ring everywhere, the menu and the account card included (spec 112: the menu is light, so primary reaches 3:1).
      const ring = focusRing(focused)
      if (!RING.test(ring)) missing.push(`${describe_(focused)}: ${ring || 'none'}`)
    }
    expect(seen.size).toBeGreaterThan(5)
    // The walk reached the page itself, not only the skip link, the sidebar and the top bar.
    expect([...seen].some((el) => el.closest('main') !== null)).toBe(true)
    expect(missing).toEqual([])
  })
})
