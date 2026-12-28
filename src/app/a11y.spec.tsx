import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'

import { SignInError, type SessionInfo, type SignInFailure } from '@/shared/api'
import { createMockApi } from '@/shared/api/mock/createMockApi'

import { RouteErrorBoundary } from './pages/RouteErrorBoundary'
import type { RouteErrorVariant } from './pages/RouteErrorPage'
import { expectNoViolations, sectionReady } from '@/test/a11y'
import { renderApp, renderAppWithApi } from './test/renderApp'

/**
 * Automated accessibility checks (spec 004, FR-005 / SC-002): every route for each role whose screen differs, the
 * screens shown outside the sections, and every dialog while open. Each check runs axe on the whole document, so
 * dialogs (rendered in a portal) are included. jest-axe turns off axe's two color rules (`color-contrast` and
 * `link-in-text-block`) because jsdom does not lay out or paint: the theme's text, focus and link colors are checked
 * by `theme.spec.tsx`, and in-text links are underlined. No other rule is turned off.
 *
 * The sweep over every section for each role is in `a11y.<role>.spec.tsx` (Git Issue #132), the language library's panel
 * and dialogs in `a11y.library.spec.tsx` and the editor forms, a content and the language selects' names in
 * `a11y.forms.spec.tsx` (Git Issue 172), so Jest runs them side by side with this file; they share `src/test/a11y.tsx`.
 */

jest.setTimeout(30_000)

describe('accessibility: axe finds no violations (spec 004)', () => {
  it('the navigation drawer on a narrow screen, open, and the sidebar with "Advanced" open (spec 015)', async () => {
    renderApp({ url: '/languages', signedInAs: 'admin' })
    await sectionReady('Languages')
    await userEvent.click(within(screen.getByRole('navigation', { name: 'Sections' })).getByRole('button', { name: 'Advanced' }))
    await expectNoViolations()
    await userEvent.click(screen.getByRole('button', { name: 'Open navigation' }))
    await screen.findByRole('dialog', { name: 'Navigation menu' })
    await expectNoViolations()
  })

  it('User Management (admin)', async () => {
    renderApp({ url: '/users', signedInAs: 'admin' })
    await sectionReady('Users')
    await expectNoViolations()
  })

  it('Audit log (admin)', async () => {
    renderApp({ url: '/audit-log', signedInAs: 'admin' })
    await sectionReady('Audit log')
    await userEvent.click(await screen.findByRole('button', { name: /Revision 3/ }))
    await screen.findByText('Languages', { selector: 'dt' })
    await expectNoViolations()
  })

  it.each([
    ['/users', 'user'],
    ['/languages/new', 'contributor'],
    ['/apps/new', 'user'],
    ['/apps/40000000-0000-4000-8000-000000000001/edit', 'contributor'],
    ['/apps/40000000-0000-4000-8000-000000000001/contents/new', 'contributor'],
    ['/inventory/requirements/word-garden/edit', 'user'],
  ] as const)('the not-authorized screen at %s for %s', async (url, role) => {
    renderApp({ url, signedInAs: role })
    await screen.findByRole('heading', { name: /not authorized|permission/i })
    await expectNoViolations()
  })

  it('the not-found screen', async () => {
    renderApp({ url: '/no-such-page', signedInAs: 'user' })
    await screen.findByRole('heading', { level: 1, name: 'Not found' })
    await expectNoViolations()
  })

  it('the sign-in screen', async () => {
    renderApp({ url: '/sign-in' })
    await screen.findByRole('heading', { level: 1 })
    await expectNoViolations()
  })

  describe('the Google sign-in screen in each state (spec 010, SC-005, T012)', () => {
    /** The app on /sign-in with a Firebase server whose Google sign-in does what `signIn` does. */
    function renderGoogleSignIn(signIn: () => Promise<SessionInfo>) {
      const { api } = createMockApi({ provider: 'firebase' })
      renderAppWithApi({ ...api, session: { ...api.session, signIn: { kind: 'google', signIn } } }, { url: '/sign-in' })
    }

    it('while signing in', async () => {
      renderGoogleSignIn(() => new Promise<SessionInfo>(() => undefined))
      await userEvent.click(await screen.findByRole('button', { name: 'Sign in with Google' }))
      await screen.findByRole('button', { name: 'Signing in…' })
      await expectNoViolations()
    })

    it.each<SignInFailure>(['not-allowed', 'rejected', 'unavailable', 'cancelled', 'popup-blocked', 'network', 'failed'])(
      'with the %s notice',
      async (reason) => {
        renderGoogleSignIn(() => Promise.reject(new SignInError(reason, 'Server message.', { email: 'stranger@example.org' })))
        await userEvent.click(await screen.findByRole('button', { name: 'Sign in with Google' }))
        await screen.findByRole('alert')
        await expectNoViolations()
      },
    )
  })

  it('the Google sign-in screen, and its not-allowed message (spec 010)', async () => {
    renderApp({ url: '/sign-in', provider: 'firebase', beforeRender: (controls) => controls.nextGoogleSignIn({ email: 'stranger@example.org' }) })
    await userEvent.click(await screen.findByRole('button', { name: 'Sign in with Google' }))
    await screen.findByRole('alert')
    await expectNoViolations()
  })

  it('the server-unavailable screen', async () => {
    renderApp({ url: '/languages', signedInAs: 'user', beforeRender: (controls) => controls.setOffline(true) })
    await screen.findByRole('heading', { name: "Can't reach the CMS server" })
    await expectNoViolations()
  })

  describe('the error screens', () => {
    beforeEach(() => {
      jest.spyOn(console, 'error').mockImplementation(() => undefined)
      jest.spyOn(console, 'warn').mockImplementation(() => undefined)
    })
    afterEach(() => jest.restoreAllMocks())

    const crash = new Error('Boom')
    const chunk = new TypeError('Failed to fetch dynamically imported module: /assets/inventory-a3Z.js')

    it.each([
      ['section', crash],
      ['section', chunk],
      ['page', crash],
      ['page', chunk],
    ] as const)('%s variant, %s', async (variant: RouteErrorVariant, error) => {
      function Failing(): never {
        throw error
      }
      render(
        <MemoryRouter>
          <RouteErrorBoundary variant={variant}>
            <Failing />
          </RouteErrorBoundary>
        </MemoryRouter>,
      )
      await screen.findByRole('heading')
      await expectNoViolations()
    })
  })

  describe('dialogs while open', () => {
    it('version notes', async () => {
      renderApp({ url: '/inventory', signedInAs: 'user' })
      await sectionReady('Content versions')
      await userEvent.click(screen.getByRole('button', { name: 'Edit version notes for Engine runtime v2 of Feed The Monster' }))
      await screen.findByRole('dialog', { name: 'Version notes' })
      await expectNoViolations()
    })

    it('a confirmation', async () => {
      // Spec 023: promote/demote is gone from Content versions; the Users page's deactivate confirmation stands in.
      renderApp({ url: '/users', signedInAs: 'admin' })
      await sectionReady('Users')
      await userEvent.click(await screen.findByRole('button', { name: 'Deactivate reviewer@partner.org' }))
      await screen.findByRole('alertdialog', { name: 'Deactivate user "reviewer@partner.org"?' })
      await expectNoViolations()
    })

    it('the token reveal', async () => {
      renderApp({ url: '/tokens', signedInAs: 'user' })
      await sectionReady('MCP & developer tools')
      const create = within(screen.getByRole('region', { name: 'Create MCP token' }))
      await userEvent.type(create.getByLabelText('Token name'), 'ci bot')
      await userEvent.click(create.getByRole('button', { name: 'Create token' }))
      await screen.findByRole('dialog')
      await screen.findByLabelText('Token value')
      await expectNoViolations()
    })

    it('the game preview', async () => {
      renderApp({ url: '/inventory', signedInAs: 'contributor' })
      await sectionReady('Content versions')
      await userEvent.click(within(screen.getByRole('list', { name: 'Feed The Monster content' })).getByRole('button', { name: 'Preview English v1 of Feed The Monster' }))
      const dialog = await screen.findByRole('dialog')
      await within(dialog).findByTitle(/^Preview:/)
      await expectNoViolations()
    })
  })
})
