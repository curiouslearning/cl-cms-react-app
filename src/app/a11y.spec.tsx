import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'jest-axe'
import { MemoryRouter } from 'react-router'

import { SignInError, type Role, type SessionInfo, type SignInFailure } from '@/shared/api'
import { createMockApi } from '@/shared/api/mock/createMockApi'
import { seedIds } from '@/shared/api/mock/seed'

import { RouteErrorBoundary } from './pages/RouteErrorBoundary'
import type { RouteErrorVariant } from './pages/RouteErrorPage'
import { renderApp, renderAppWithApi } from './test/renderApp'

/**
 * Automated accessibility checks (spec 004, FR-005 / SC-002): every route for each role whose screen differs, the
 * screens shown outside the sections, and every dialog while open. Each check runs axe on the whole document, so
 * dialogs (rendered in a portal) are included. jest-axe turns off axe's two color rules (`color-contrast` and
 * `link-in-text-block`) because jsdom does not lay out or paint: the theme's text, focus and link colors are checked
 * by `theme.spec.tsx`, and in-text links are underlined. No other rule is turned off.
 */

jest.setTimeout(30_000)

async function expectNoViolations() {
  expect(await axe(document.body)).toHaveNoViolations()
}

/** Waits for a section's heading and for its data to finish loading. */
async function sectionReady(title: string) {
  await screen.findByRole('heading', { level: 1, name: title })
  await waitFor(() => expect(screen.queryByText(/^Loading/)).not.toBeInTheDocument())
}

const SECTIONS: readonly (readonly [url: string, title: string])[] = [
  // Git Issue 111: Home, what needs attention.
  ['/', 'Home'],
  ['/languages', 'Languages'],
  // Spec 024: a language's page (Apps tab).
  ['/languages/sw', 'Swahili'],
  // Spec 007: the language-scoped sections, their lists and a saved item's page.
  ['/library', 'Language library'],
  ['/library?tab=phonemes', 'Language library'],
  ['/library?tab=syllables', 'Language library'],
  ['/library?tab=words', 'Language library'],
  ['/library?tab=sentences', 'Language library'],
  [`/library?tab=letters&asset=${seedIds.grapheme('c')}`, 'Language library'],
  [`/library?tab=words&asset=${seedIds.word('cat')}`, 'Language library'],
  // Git Issue #43: the parent app's UI text (empty in the seed; the page's own spec checks it with strings).
  ['/ui-text', 'UI text'],
  ['/inventory', 'Content versions'],
  // Git Issue #46: the activity library, with a book's language tier picked.
  ['/activity-library?engine=word-garden&book=the-fox&language=sw', 'Activity library'],
  // Git Issue #75 (US6): a language with no versions of a game, checked against the game's lists (the check path).
  ['/activity-library?engine=feed-the-monster&language=zu', 'Activity library'],
  // CLT-130: a language's asset set and its apps' checks.
  ['/inventory/requirements/language-assets', 'Language assets'],
  // Git Issue #75: a game's requirement versions (none saved in the seed; its own spec checks it with versions).
  ['/inventory/requirements/word-garden/versions', 'Requirement versions'],
  ['/upload', 'Upload content'],
  // Git Issue 123: the manifests list.
  ['/manifests', 'Manifests'],
  ['/publish', 'Publish'],
  ['/tokens', 'MCP & developer tools'],
  // Spec 008: the apps list, an app with its contents and schema, and a content (Form tab).
  ['/apps', 'Game library'],
  ['/apps/40000000-0000-4000-8000-000000000001', 'Game library'],
  ['/apps/40000000-0000-4000-8000-000000000001/contents/50000000-0000-4000-8000-000000000001', 'Game library'],
  // Spec 013: an app's schema versions and one version.
  ['/apps/40000000-0000-4000-8000-000000000001/schema/versions', 'Game library'],
  ['/apps/40000000-0000-4000-8000-000000000001/schema/versions/1', 'Game library'],
]

const ROLES: readonly Role[] = ['contributor', 'user', 'admin']

describe('accessibility: axe finds no violations (spec 004)', () => {
  describe.each(ROLES)('signed in as %s', (role) => {
    it.each(SECTIONS)('%s', async (url, title) => {
      renderApp({ url, signedInAs: role })
      await sectionReady(title)
      await expectNoViolations()
    })
  })

  // Git Issue 123: a manifest's address holds an id the mock makes on its first read, so it is opened from the list.
  it.each(ROLES)('a manifest, opened from the list, signed in as %s', async (role) => {
    renderApp({ url: '/manifests', signedInAs: role })
    await sectionReady('Manifests')
    // Git Issue 116: the list is a panel of links (name, language, purpose); the manifest opens beside it, its name an h2.
    await userEvent.click(await screen.findByRole('link', { name: /^English/ }))
    await screen.findByRole('heading', { level: 2, name: 'English' })
    await waitFor(() => expect(screen.queryByText(/^Loading/)).not.toBeInTheDocument())
    await expectNoViolations()
  })

  it('the navigation drawer on a narrow screen, open, and the sidebar with "Advanced" open (spec 015)', async () => {
    renderApp({ url: '/languages', signedInAs: 'admin' })
    await sectionReady('Languages')
    await userEvent.click(within(screen.getByRole('navigation', { name: 'Sections' })).getByRole('button', { name: 'Advanced' }))
    await expectNoViolations()
    await userEvent.click(screen.getByRole('button', { name: 'Open navigation' }))
    await screen.findByRole('dialog', { name: 'Navigation menu' })
    await expectNoViolations()
  })

  it.each([
    ['/languages/new', 'user'],
    ['/languages/sw/edit', 'user'],
    ['/apps/new', 'admin'],
    ['/apps/40000000-0000-4000-8000-000000000001/edit', 'admin'],
    // Spec 013: the schema builder.
    ['/apps/40000000-0000-4000-8000-000000000001/schema', 'admin'],
    // Git Issue #75: the requirements editor (a book's list).
    ['/inventory/requirements/word-garden/edit?book=the-fox', 'admin'],
    ['/apps/40000000-0000-4000-8000-000000000001/contents/new', 'user'],
  ] as const)('the editor form at %s', async (url, role) => {
    renderApp({ url, signedInAs: role })
    // The language form is a page of its own with no card heading (spec 077, US3); the others have h2 card titles.
    if (url.startsWith('/languages/')) await screen.findByLabelText('Display name')
    else await screen.findAllByRole('heading', { level: 2 })
    await waitFor(() => expect(screen.queryByText(/^Loading/)).not.toBeInTheDocument())
    await expectNoViolations()
  })

  it('a content’s JSON tab and an opened level (spec 008)', async () => {
    renderApp({ url: '/apps/40000000-0000-4000-8000-000000000001/contents/50000000-0000-4000-8000-000000000001', signedInAs: 'user' })
    await sectionReady('Game library')
    await userEvent.click(await screen.findByRole('button', { name: 'Open Level 1' }))
    await userEvent.click(screen.getByRole('button', { name: 'Open Puzzle 1' }))
    await expectNoViolations()
    await userEvent.click(screen.getByRole('tab', { name: 'JSON' }))
    await expectNoViolations()
  })

  it.each(['/apps/40000000-0000-4000-8000-000000000001', '/apps/40000000-0000-4000-8000-000000000001/contents/50000000-0000-4000-8000-000000000001'])(
    'names every language select on %s distinctly from the header’s picker (spec 008)',
    async (url) => {
      renderApp({ url, signedInAs: 'user' })
      await sectionReady('Game library')
      const names = screen.getAllByRole('combobox').map((c) => document.querySelector(`label[for="${c.id}"]`)?.textContent ?? '')
      expect(names).toContain('Language')
      expect(new Set(names).size).toBe(names.length)
    },
  )

  it('names the Language assets page’s picker apart from the header’s (CLT-130 QA, spec 008)', async () => {
    renderApp({ url: '/inventory/requirements/language-assets', signedInAs: 'user' })
    await sectionReady('Language assets')
    await screen.findByLabelText('Language to check')
    const names = screen.getAllByRole('combobox').map((c) => document.querySelector(`label[for="${c.id}"]`)?.textContent ?? '')
    expect(names).toContain('Language')
    expect(new Set(names).size).toBe(names.length)
  })

  describe('the language library (spec 016, FR-040)', () => {
    const TABS = ['letters', 'phonemes', 'syllables', 'words', 'sentences'] as const
    const FIRST_FIELD = { letters: 'Text', phonemes: 'Label', syllables: 'Text', words: 'Text', sentences: 'Text' } as const

    it.each(TABS)('the detail panel of the first item on the %s tab', async (tab) => {
      renderApp({ url: `/library?tab=${tab}`, signedInAs: 'user' })
      await sectionReady('Language library')
      const table = await screen.findByRole('table')
      await userEvent.click(within(table).getAllByRole('button').find((b) => b.getAttribute('aria-labelledby')?.endsWith('-text')) as HTMLElement)
      const aside = await screen.findByRole('complementary', { name: 'Asset detail' })
      await within(aside).findByRole('heading', { name: 'Used by', level: 3 })
      await expectNoViolations()
    })

    it.each(TABS)('the "Add or upload" dialog on the %s tab', async (tab) => {
      renderApp({ url: `/library?tab=${tab}`, signedInAs: 'user' })
      await sectionReady('Language library')
      await userEvent.click(await screen.findByRole('button', { name: 'Add or upload' }))
      const dialog = await screen.findByRole('dialog', { name: /^Add a/ })
      await within(dialog).findByLabelText(FIRST_FIELD[tab])
      await expectNoViolations()
    })

    it.each(TABS)('the "Edit" dialog on the %s tab', async (tab) => {
      renderApp({ url: `/library?tab=${tab}`, signedInAs: 'user' })
      await sectionReady('Language library')
      const table = await screen.findByRole('table')
      await userEvent.click(within(table).getAllByRole('button').find((b) => b.getAttribute('aria-labelledby')?.endsWith('-text')) as HTMLElement)
      await userEvent.click(await screen.findByRole('button', { name: 'Edit' }))
      const dialog = await screen.findByRole('dialog', { name: /^Edit/ })
      await within(dialog).findByLabelText(FIRST_FIELD[tab])
      await expectNoViolations()
    })

    it('the delete confirmation and the referenced-letter notice', async () => {
      renderApp({ url: `/library?tab=letters&asset=${seedIds.grapheme('c')}`, signedInAs: 'user' })
      await sectionReady('Language library')
      await userEvent.click(await screen.findByRole('button', { name: 'Delete' }))
      await screen.findByRole('alertdialog')
      await expectNoViolations()
      await userEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Delete' }))
      await screen.findByRole('button', { name: 'Show where' })
      await expectNoViolations()
    })

    it('the filter bar with a refused filter, an empty result and the read-only note', async () => {
      const first = renderApp({ url: '/library?tab=words&usedBy=gone', signedInAs: 'user' })
      await screen.findByRole('button', { name: 'Clear filters' })
      await expectNoViolations()
      first.unmount()
      const second = renderApp({ url: '/library?tab=words&q=zzz', signedInAs: 'contributor' })
      await screen.findByText('No items match these filters')
      await screen.findByText('Contributors have read-only access to the library.')
      await expectNoViolations()
      second.unmount()
    })
  })

  it('User Management (admin)', async () => {
    renderApp({ url: '/users', signedInAs: 'admin' })
    await sectionReady('Users')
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
      await userEvent.click(screen.getByRole('button', { name: 'Edit version notes for Engine runtime v2' }))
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
      await userEvent.click(within(screen.getByRole('list', { name: 'Feed The Monster content' })).getByRole('button', { name: 'Preview English v1' }))
      const dialog = await screen.findByRole('dialog')
      await within(dialog).findByTitle(/^Preview:/)
      await expectNoViolations()
    })
  })
})
