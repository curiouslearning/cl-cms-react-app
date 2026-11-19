import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { tabTo } from '@/test/keyboard'

import * as fx from '@/test/contractFixtures'

import { renderApp, renderHttpApp } from './test/renderApp'

const nav = () => screen.getByRole('navigation', { name: 'Sections' })

describe('App shell and routing (US1)', () => {
  it('shows only the sign-in screen when signed out, whatever the address', async () => {
    renderApp({ url: '/inventory' })
    expect(await screen.findByText('Sign in with your Curious Learning Google account to manage content.')).toBeInTheDocument()
    expect(screen.queryByRole('navigation', { name: 'Sections' })).not.toBeInTheDocument()
  })

  it('opens the Languages section at the root address', async () => {
    const { router } = renderApp({ url: '/', signedInAs: 'admin' })
    expect(await screen.findByRole('heading', { name: 'Languages' })).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/languages')
  })

  it('navigates by address and marks the current section', async () => {
    const { router } = renderApp({ url: '/languages', signedInAs: 'user' })
    await userEvent.click(await within(await screen.findByRole('navigation', { name: 'Sections' })).findByRole('link', { name: 'Content versions' }))
    // Declarative routing navigates in a transition (T039): the location commits once the section's code is loaded.
    expect(await screen.findByRole('heading', { name: 'Content versions' })).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/inventory')
    expect(within(nav()).getByRole('link', { name: 'Content versions' })).toHaveAttribute('aria-current', 'page')
    expect(within(nav()).getByRole('link', { name: 'Languages' })).not.toHaveAttribute('aria-current')
  })

  it('supports the browser back button', async () => {
    const { router } = renderApp({ url: '/languages', signedInAs: 'user' })
    await userEvent.click(await within(await screen.findByRole('navigation', { name: 'Sections' })).findByRole('link', { name: 'Content versions' }))
    await screen.findByRole('heading', { name: 'Content versions' })
    await router.navigate(-1)
    expect(await screen.findByRole('heading', { name: 'Languages' })).toBeInTheDocument()
  })

  it('hides User Management from non-admins and refuses its address', async () => {
    renderApp({ url: '/users', signedInAs: 'user' })
    expect(await screen.findByRole('heading', { name: 'Not authorized' })).toBeInTheDocument()
    expect(within(nav()).queryByRole('link', { name: 'Users' })).not.toBeInTheDocument()
  })

  it('lists User Management for admins', async () => {
    renderApp({ url: '/users', signedInAs: 'admin' })
    expect(await screen.findByRole('heading', { name: 'Users' })).toBeInTheDocument()
    expect(within(nav()).getByRole('link', { name: 'Users' })).toBeInTheDocument()
  })

  it('shows "page not found" for unknown addresses', async () => {
    renderApp({ url: '/nowhere', signedInAs: 'contributor' })
    expect(await screen.findByRole('heading', { level: 1, name: 'Not found' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Go to the CMS home' })).toHaveAttribute('href', '/')
  })

  it('shows who is signed in and signs out to the sign-in screen', async () => {
    const { router } = renderApp({ url: '/publish', signedInAs: 'contributor' })
    const account = within(await screen.findByRole('region', { name: 'Account' }))
    expect(account.getByText('contributor@curiouslearning.org')).toBeInTheDocument()
    expect(account.getByText('contributor')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Sign out' }))
    expect(await screen.findByRole('button', { name: 'Sign in as admin' })).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/sign-in')
  })

  it('returns to sign-in with a notice when the session expires', async () => {
    const { controls, router } = renderApp({ url: '/inventory', signedInAs: 'admin' })
    await screen.findByRole('heading', { name: 'Content versions' })
    controls.expireSession()
    await userEvent.click(within(nav()).getByRole('link', { name: 'Languages' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Your session has expired. Sign in again to continue.')
    expect(router.state.location.pathname).toBe('/sign-in')
  })

  it('signs in from the sign-in screen and lands on the requested section', async () => {
    const { router } = renderApp({ url: '/manifests' })
    await userEvent.click(await screen.findByRole('button', { name: 'Sign in as user' }))
    expect(await screen.findByRole('heading', { name: 'Manifests' })).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/manifests')
  })
})

describe('Server unavailable vs signed out (US1)', () => {
  const unavailable = () => screen.findByRole('heading', { name: "Can't reach the CMS server" })

  it('shows the unavailable message, not sign-in or any section, when the server cannot be reached', async () => {
    renderApp({ url: '/inventory', signedInAs: 'admin', beforeRender: (c) => c.setOffline(true) })
    expect(await unavailable()).toBeInTheDocument()
    expect(screen.getByRole('alert')).toHaveTextContent("The CMS server didn't answer. Check your connection.")
    expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^Sign in as/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('navigation', { name: 'Sections' })).not.toBeInTheDocument()
  })

  it('shows the unavailable message when the server answers with an error at start-up', async () => {
    renderApp({ url: '/languages', beforeRender: (c) => c.failNext('Internal Server Error') })
    // The server answered, so the heading doesn't claim it was unreachable (spec 005, T013).
    expect(await screen.findByRole('heading', { name: "The CMS can't check your session" })).toBeInTheDocument()
    // A plain reason in the alert, the server's own text as detail (spec 005, US4).
    expect(screen.getByRole('alert')).toHaveTextContent('The CMS server ran into a problem on its side.')
    expect(screen.getByText('Details: Internal Server Error')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^Sign in as/ })).not.toBeInTheDocument()
  })

  it('continues to the requested section on retry when the server is back and I have a session', async () => {
    const { controls, router } = renderApp({ url: '/manifests', signedInAs: 'user', beforeRender: (c) => c.setOffline(true) })
    await unavailable()
    controls.setOffline(false)
    await userEvent.click(screen.getByRole('button', { name: 'Retry' }))
    expect(await screen.findByRole('heading', { name: 'Manifests' })).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/manifests')
  })

  it('goes to sign-in on retry when I have no session, then on to the requested section', async () => {
    const { controls, router } = renderApp({ url: '/inventory', beforeRender: (c) => c.setOffline(true) })
    await unavailable()
    controls.setOffline(false)
    await userEvent.click(screen.getByRole('button', { name: 'Retry' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Sign in as user' }))
    expect(await screen.findByRole('heading', { name: 'Content versions' })).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/inventory')
  })

  it('keeps the unavailable message when the retry fails too', async () => {
    renderApp({ url: '/inventory', beforeRender: (c) => c.setOffline(true) })
    await unavailable()
    await userEvent.click(screen.getByRole('button', { name: 'Retry' }))
    expect(await unavailable()).toBeInTheDocument()
    expect(screen.getByRole('alert')).toHaveTextContent("The CMS server didn't answer.")
  })

  it('shows sign-in as before when the server says nobody is signed in', async () => {
    renderApp({ url: '/inventory' })
    expect(await screen.findByRole('button', { name: 'Sign in as admin' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: "Can't reach the CMS server" })).not.toBeInTheDocument()
  })

  it('keeps me signed in and shows the connection problem in the section when the server goes away', async () => {
    const { controls } = renderApp({ url: '/languages', signedInAs: 'admin' })
    await screen.findByRole('heading', { name: 'Languages' })
    controls.setOffline(true)
    await userEvent.click(within(nav()).getByRole('link', { name: 'Content versions' }))
    const main = screen.getByRole('main')
    expect(await within(main).findByRole('heading', { name: 'Content versions' })).toBeInTheDocument()
    expect(
      (await within(main).findAllByRole('alert')).some((el) => el.textContent?.includes("Can't reach the CMS server")),
    ).toBe(true)
    expect(nav()).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Sign out' })).toBeInTheDocument()
  })
})

// Only key presses after the page has loaded: Tab, Shift+Tab, Enter, Space, Escape and typing (US4, FR-009).
describe('Keyboard-only main flows (US4)', () => {

  it('signs in with the keyboard', async () => {
    const user = userEvent.setup()
    const { router } = renderApp()
    await tabTo(user, await screen.findByRole('button', { name: 'Sign in as admin' }))
    await user.keyboard('{Enter}')
    expect(await screen.findByRole('heading', { name: 'Languages' })).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/languages')
  })

  it('moves between sections with the keyboard and marks the current one', async () => {
    const user = userEvent.setup()
    const { router } = renderApp({ url: '/languages', signedInAs: 'user' })
    await screen.findByRole('heading', { name: 'Languages' })
    await tabTo(user, within(nav()).getByRole('link', { name: 'Content versions' }))
    await user.keyboard('{Enter}')
    expect(await screen.findByRole('heading', { name: 'Content versions' })).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/inventory')
    expect(within(nav()).getByRole('link', { name: 'Content versions' })).toHaveAttribute('aria-current', 'page')
    // Shift+Tab walks back to an earlier section.
    await tabTo(user, within(nav()).getByRole('link', { name: 'Languages' }), { shift: true })
    await user.keyboard('{Enter}')
    expect(await screen.findByRole('heading', { name: 'Languages' })).toBeInTheDocument()
  })

  it('signs out with the keyboard', async () => {
    const user = userEvent.setup()
    const { router } = renderApp({ url: '/publish', signedInAs: 'contributor' })
    await screen.findByRole('heading', { name: 'Publish' })
    await tabTo(user, screen.getByRole('button', { name: 'Sign out' }))
    await user.keyboard('{Enter}')
    expect(await screen.findByRole('button', { name: 'Sign in as admin' })).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/sign-in')
  })

  it('adds a language with the keyboard', async () => {
    const user = userEvent.setup()
    const { controls } = renderApp({ url: '/languages', signedInAs: 'user' })
    await screen.findByRole('table')
    await tabTo(user, screen.getByRole('link', { name: 'Add language' }))
    await user.keyboard('{Enter}')
    const form = await screen.findByRole('region', { name: 'Add language' })
    // The form puts focus in its first field.
    await waitFor(() => expect(within(form).getByLabelText('Language code')).toHaveFocus())
    await user.keyboard('yo')
    await user.tab()
    expect(within(form).getByLabelText('Display name')).toHaveFocus()
    await user.keyboard('Yoruba{Enter}')
    expect(await screen.findByText('Language created (in setup)')).toBeInTheDocument()
    expect(controls.db.languages.some((l) => l.code === 'yo' && l.displayName === 'Yoruba')).toBe(true)
  })

  it('deletes a language through its confirmation dialog with the keyboard', async () => {
    const user = userEvent.setup()
    const { controls } = renderApp({ url: '/languages', signedInAs: 'admin' })
    await screen.findByRole('table')
    const deleteZu = screen.getByRole('button', { name: 'Delete zu' })
    await tabTo(user, deleteZu)
    await user.keyboard('{Enter}')
    const dialog = await screen.findByRole('alertdialog')
    expect(dialog).toContainElement(document.activeElement instanceof HTMLElement ? document.activeElement : null)
    // Escape closes it without deleting, and focus goes back to the Delete button.
    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())
    expect(controls.db.languages.some((l) => l.code === 'zu')).toBe(true)
    await waitFor(() => expect(deleteZu).toHaveFocus())
    // Open it again and confirm with the keyboard.
    await user.keyboard('{Enter}')
    const again = await screen.findByRole('alertdialog')
    await tabTo(user, within(again).getByRole('button', { name: 'Delete' }))
    await user.keyboard('{Enter}')
    expect(await screen.findByText('Language "zu" deleted')).toBeInTheDocument()
    expect(controls.db.languages.some((l) => l.code === 'zu')).toBe(false)
  })

  it('creates an MCP token and dismisses the token dialog with the keyboard', async () => {
    const user = userEvent.setup()
    renderApp({ url: '/tokens', signedInAs: 'user' })
    const nameField = await screen.findByLabelText('Token name')
    await tabTo(user, nameField)
    await user.keyboard('ci upload bot{Enter}')
    const dialog = await screen.findByRole('dialog', { name: 'New MCP token — ci upload bot' })
    expect(dialog).toContainElement(document.activeElement instanceof HTMLElement ? document.activeElement : null)
    await tabTo(user, within(dialog).getByRole('button', { name: "I've saved it — close" }))
    await user.keyboard('{Enter}')
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    // Focus returns to where the token was created, so the next Tab continues from the form.
    await waitFor(() => expect(screen.getByLabelText('Token name')).toHaveFocus())
    expect(within(screen.getByRole('main')).getByText('ci upload bot')).toBeInTheDocument()
  })

  it('retries from the server-unavailable screen with the keyboard', async () => {
    const user = userEvent.setup()
    const { controls } = renderApp({ url: '/languages', beforeRender: (c) => c.setOffline(true) })
    await tabTo(user, await screen.findByRole('button', { name: 'Retry' }))
    controls.setOffline(false)
    await user.keyboard('{Enter}')
    expect(await screen.findByRole('button', { name: 'Sign in as admin' })).toBeInTheDocument()
  })
})

describe('Against the CMS API over HTTP (spec 003, US1)', () => {
  it('offers the role picker when the server uses mock sign-in, signs in on the server and opens the section', async () => {
    const { server, router } = renderHttpApp({
      url: '/manifests',
      routes: {
        'GET /api/me': { json: fx.signedOutJson },
        'POST /api/session': { status: 201, json: fx.signedInJson },
        'GET /api/manifests': { json: [] },
        'GET /api/publishing': { json: fx.deliveryStatusJson },
      },
    })
    await userEvent.click(await screen.findByRole('button', { name: 'Sign in as user' }))
    expect(await screen.findByRole('heading', { name: 'Manifests' })).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/manifests')
    expect(within(screen.getByRole('region', { name: 'Account' })).getByText('Ed Itor')).toBeInTheDocument()
    expect(server.calls.find((c) => c.method === 'POST' && c.path === '/api/session')?.body).toEqual({ role: 'user' })
  })

  it('signs out on the server and returns to the sign-in screen', async () => {
    const { server } = renderHttpApp({
      url: '/manifests',
      routes: {
        'GET /api/me': { json: fx.signedInJson },
        'DELETE /api/session': { status: 204 },
        'GET /api/manifests': { json: [] },
        'GET /api/publishing': { json: fx.deliveryStatusJson },
      },
    })
    await screen.findByRole('heading', { name: 'Manifests' })
    await userEvent.click(screen.getByRole('button', { name: 'Sign out' }))
    expect(await screen.findByRole('button', { name: 'Sign in as admin' })).toBeInTheDocument()
    expect(server.calls.some((c) => c.method === 'DELETE' && c.path === '/api/session')).toBe(true)
  })

  it('explains a gateway error in plain words, with the status and request id as detail (spec 005, US4)', async () => {
    renderHttpApp({ routes: { 'GET /api/me': { status: 502, headers: { 'X-Request-Id': 'gw-1' }, text: 'Bad Gateway' } } })
    expect(await screen.findByRole('heading', { name: "Can't reach the CMS server" })).toBeInTheDocument()
    expect(screen.getByRole('alert')).toHaveTextContent("The CMS server isn't responding right now.")
    expect(screen.getByText('Details: HTTP 502 (request gw-1)')).toBeInTheDocument()
  })

  it("shows Can't reach the CMS server when the API does not answer", async () => {
    renderHttpApp({ routes: { 'GET /api/me': { reject: new TypeError('Failed to fetch') } } })
    expect(await screen.findByRole('heading', { name: "Can't reach the CMS server" })).toBeInTheDocument()
  })

  it('offers Sign in with Google, and no role picker, when the server uses Firebase (spec 010)', async () => {
    renderHttpApp({ routes: { 'GET /api/me': { json: fx.firebaseSignedOutJson } } })
    expect(await screen.findByRole('button', { name: 'Sign in with Google' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^Sign in as/ })).not.toBeInTheDocument()
  })

  it.each([
    ['the retired google provider', { ...fx.signedOutJson, provider: 'google' }],
    ['a firebase answer without its settings', { ...fx.firebaseSignedOutJson, firebase: undefined }],
    ['a firebase answer with an empty project', { ...fx.firebaseSignedOutJson, firebase: { ...fx.firebaseConfigJson, projectId: '' } }],
  ])('shows the session-check failure screen, not a sign-in screen, for %s (spec 010, FR-011, T018)', async (_name, json) => {
    renderHttpApp({ routes: { 'GET /api/me': { json } } })
    expect(await screen.findByRole('heading', { level: 1, name: "The CMS can't check your session" })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Sign in with Google' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^Sign in as/ })).not.toBeInTheDocument()
  })

  it('never says the session expired when the server refuses the Google token (401) (spec 010, FR-005, T018)', async () => {
    renderHttpApp({
      url: '/languages',
      routes: {
        'GET /api/me': { json: fx.firebaseSignedOutJson },
        'POST /api/session': { status: 401, json: fx.errorJson('UNAUTHENTICATED', 'Invalid ID token') },
      },
    })
    await userEvent.click(await screen.findByRole('button', { name: 'Sign in with Google' }))
    expect(await screen.findByRole('alert')).toHaveTextContent("Google sign-in couldn't be verified. Try again.")
    expect(screen.queryByText(/session has expired/i)).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Sign in with Google' })).toBeEnabled()
  })

  it('signs in with Google against the server and opens the CMS (spec 010, US1 scenario 3)', async () => {
    const { server } = renderHttpApp({
      url: '/languages',
      routes: {
        'GET /api/me': { json: fx.firebaseSignedOutJson },
        'POST /api/session': { status: 200, json: fx.firebaseSignedInJson },
        'GET /api/languages': { json: [fx.languageJson] },
        'GET /api/languages/_states': { json: fx.languageStatesJson },
        'GET /api/publishing': { json: fx.deliveryStatusJson },
        'GET /api/publishing/changes': { json: fx.changesJson },
      },
    })
    await userEvent.click(await screen.findByRole('button', { name: 'Sign in with Google' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Languages' })).toBeInTheDocument()
    expect(server.calls.find((c) => c.method === 'POST')).toMatchObject({ path: '/api/session', body: { idToken: 'test-google-id-token' } })
  })
})

describe('Against the CMS API over HTTP (spec 003, US2)', () => {
  const adminJson = { ...fx.signedInJson, user: { ...fx.sessionUserJson, email: 'admin@curiouslearning.org', role: 'admin' } }
  const server = {
    'GET /api/me': { json: adminJson },
    'GET /api/publishing': { json: fx.deliveryStatusJson },
    'GET /api/publishing/changes': { json: fx.changesJson },
    'GET /api/languages': { json: [fx.languageJson] },
    'GET /api/languages/_states': { json: fx.languageStatesJson },
    'GET /api/content-items': { json: [fx.contentItemJson] },
    'GET /api/engines': { json: [fx.engineJson] },
    'GET /api/manifests': { json: [fx.manifestSummaryJson] },
    [`GET /api/manifests/${fx.manifestSummaryJson.id}`]: { json: fx.manifestJson },
    'GET /api/engine-slugs': { json: [fx.reservedEngineJson] },
    'GET /api/core-slugs': { json: [fx.coreSlugJson] },
    'GET /api/mcp-tokens': { json: [fx.tokenJson] },
    'GET /api/users': { json: [fx.userJson] },
  }

  it('shows every supported section with the server data', async () => {
    const { server: api, router } = renderHttpApp({ url: '/languages', routes: server })
    await screen.findByRole('main')
    const main = () => within(screen.getByRole('main'))
    expect(await main().findByText('Kiswahili')).toBeInTheDocument()

    await userEvent.click(within(nav()).getByRole('link', { name: 'Content versions' }))
    expect(await main().findByRole('heading', { name: 'Content versions' })).toBeInTheDocument()
    expect(await main().findAllByText(/Word Garden/)).not.toHaveLength(0)

    await userEvent.click(within(nav()).getByRole('link', { name: 'Manifests' }))
    await userEvent.click(await main().findByRole('link', { name: 'Swahili' }))
    // The public address is the one the server reported.
    expect(await main().findByText(fx.manifestSummaryJson.publicUrl)).toBeInTheDocument()

    await userEvent.click(within(nav()).getByRole('link', { name: 'Publish' }))
    expect(await main().findByRole('heading', { name: 'Publish' })).toBeInTheDocument()

    await userEvent.click(within(nav()).getByRole('button', { name: 'Advanced' }))
    await userEvent.click(within(nav()).getByRole('link', { name: 'MCP & developer tools' }))
    expect(await main().findAllByText('ci bot')).not.toHaveLength(0)

    await userEvent.click(within(nav()).getByRole('link', { name: 'Users' }))
    expect(await main().findByText('contributor@curiouslearning.org')).toBeInTheDocument()

    await userEvent.click(within(nav()).getByRole('link', { name: 'Upload content' }))
    expect(await main().findByRole('heading', { name: 'Upload content' })).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/upload')
    // Every request carried the session cookie.
    expect(api.calls.every((c) => c.credentials === 'include')).toBe(true)
  })

  it('shows the server message when an action fails', async () => {
    renderHttpApp({
      url: '/languages',
      routes: {
        ...server,
        'GET /api/languages': { json: [{ ...fx.languageJson, code: 'zu', gamesInProduction: 0, gamesInDevelopment: 0 }] },
        'GET /api/languages/_states': { json: fx.languageStatesJson },
        'DELETE /api/languages/zu': { status: 409, json: fx.errorJson('CONFLICT', 'Language "zu" is still in use') },
      },
    })
    await userEvent.click(await screen.findByRole('button', { name: 'Delete zu' }))
    await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Delete' }))
    expect(await screen.findByText('Language "zu" is still in use')).toBeInTheDocument()
  })

  it('ends a refusal toast with the request id, so it can be quoted in a report (spec 005, US3)', async () => {
    renderHttpApp({
      url: '/languages',
      routes: {
        ...server,
        'GET /api/languages': { json: [{ ...fx.languageJson, code: 'zu', gamesInProduction: 0, gamesInDevelopment: 0 }] },
        'GET /api/languages/_states': { json: fx.languageStatesJson },
        'DELETE /api/languages/zu': {
          status: 409,
          headers: { 'X-Request-Id': 'fd142c5e' },
          json: fx.errorJson('CONFLICT', 'Language "zu" is still in use'),
        },
      },
    })
    await userEvent.click(await screen.findByRole('button', { name: 'Delete zu' }))
    await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Delete' }))
    expect(await screen.findByText('Language "zu" is still in use (request fd142c5e)')).toBeInTheDocument()
  })

  it('returns to sign-in with the expired notice when the server says the session ended', async () => {
    renderHttpApp({
      url: '/inventory',
      routes: {
        ...server,
        'GET /api/content-items': { status: 401, json: fx.errorJson('UNAUTHENTICATED', 'Session ended') },
      },
    })
    expect(await screen.findByRole('alert')).toHaveTextContent('Your session has expired. Sign in again to continue.')
  })

  it('shows an unexpected-answer error in the section when the server sends the wrong shape', async () => {
    renderHttpApp({ url: '/languages', routes: { ...server, 'GET /api/languages': { json: { languages: [] } } } })
    expect(
      await within(await screen.findByRole('main')).findByText(
        'The CMS server sent an unexpected answer ($: expected an array).',
      ),
    ).toBeInTheDocument()
  })
})

describe('Against the CMS API over HTTP (spec 003, US4)', () => {
  const token = 'P'.repeat(43)
  const previewJson = {
    token,
    title: 'Word Garden — sw',
    engineTitle: 'Word Garden',
    bookSlug: null,
    langCode: 'sw',
    channel: 'development',
    orientation: 'landscape',
    entryQuery: '?cr_lang=sw',
    entryUrl: `/api/previews/${token}/?cr_lang=sw`,
    expiresAt: fx.T,
    zips: [],
  }
  const server = {
    'GET /api/me': { json: fx.signedInJson },
    'GET /api/publishing': { json: fx.deliveryStatusJson },
    'GET /api/languages': { json: [fx.languageJson] },
    'GET /api/languages/_states': { json: fx.languageStatesJson },
    'GET /api/content-items': { json: [fx.contentItemJson] },
    'GET /api/engines': { json: [fx.engineJson] },
    'GET /api/engine-slugs': { json: [fx.reservedEngineJson] },
    'GET /api/core-slugs': { json: [] },
    'POST /api/content-items': { status: 201, json: { item: fx.contentItemJson, autoAddedTo: null, deduped: false } },
    [`POST /api/content-items/${fx.contentItemJson.id}/previews`]: { status: 201, json: previewJson },
    [`GET /api/previews/${token}/`]: { text: '<!doctype html><title>game</title>' },
  }

  it('uploads a language pack with its icon to the server', async () => {
    const { server: api } = renderHttpApp({ url: '/upload', routes: server })
    const lang = within(await screen.findByRole('region', { name: 'Upload language pack (ZIP + app icon)' }))
    await userEvent.selectOptions(await lang.findByLabelText('Initialized engine'), 'wordgarden — no core')
    await userEvent.selectOptions(lang.getByLabelText('Language'), 'sw')
    await userEvent.upload(lang.getByLabelText('ZIP file'), new File([new Uint8Array(3000)], 'sw.zip', { type: 'application/zip' }))
    await userEvent.upload(lang.getByLabelText('App icon (PNG)'), new File(['png'], 'icon.png', { type: 'image/png' }))
    await userEvent.click(lang.getByRole('button', { name: 'Upload language pack' }))
    expect(await screen.findByText('Language pack uploaded (development)')).toBeInTheDocument()
    const upload = api.calls.find((c) => c.method === 'POST' && c.path === '/api/content-items')
    expect(upload?.form?.get('kind')).toBe('lang')
    expect(upload?.form?.get('langCode')).toBe('sw')
    expect(upload?.form?.get('icon')).toBeInstanceOf(File)
    expect(upload?.headers['idempotency-key']).toEqual(expect.any(String))
  })

  it("shows the server's refusal of the icon with its request id (spec 019, AC5)", async () => {
    renderHttpApp({
      url: '/upload',
      routes: {
        ...server,
        'POST /api/content-items': { status: 400, headers: { 'X-Request-Id': 'r-1' }, json: fx.errorJson('BAD_REQUEST', 'The icon is not a PNG image') },
      },
    })
    const lang = within(await screen.findByRole('region', { name: 'Upload language pack (ZIP + app icon)' }))
    await userEvent.selectOptions(await lang.findByLabelText('Initialized engine'), 'wordgarden — no core')
    await userEvent.selectOptions(lang.getByLabelText('Language'), 'sw')
    await userEvent.upload(lang.getByLabelText('ZIP file'), new File([new Uint8Array(3000)], 'sw.zip', { type: 'application/zip' }))
    await userEvent.upload(lang.getByLabelText('App icon (PNG)'), new File(['png'], 'icon.png', { type: 'image/png' }))
    await userEvent.click(lang.getByRole('button', { name: 'Upload language pack' }))
    expect(await screen.findByText('The icon is not a PNG image (request r-1)')).toBeInTheDocument()
  })

  it('shows the pack icon from the server and plays its preview from the address the server gives', async () => {
    renderHttpApp({ url: '/inventory', routes: server })
    const thumb = await screen.findByRole('button', { name: 'Preview Swahili v3' })
    expect(thumb.querySelector('img')).toHaveAttribute('src', `/api/content-items/${fx.contentItemJson.id}/icon`)
    await userEvent.click(thumb)
    const dialog = within(await screen.findByRole('dialog'))
    expect(await dialog.findByTitle(/^Preview: Word Garden — sw/)).toHaveAttribute('src', `/api/previews/${token}/?cr_lang=sw`)
  })
})

describe('Against the CMS API over HTTP: unknown user types survive a save (spec 003, T031)', () => {
  it('shows an unknown user type as such and sends it back unchanged when the manifest is saved', async () => {
    const id = fx.manifestSummaryJson.id
    const other = {
      ...fx.manifestJson,
      type: 'other',
      langCode: null,
      name: 'Pilot',
      entries: [{ ...fx.manifestEntryJson, userType: 'teacher' }],
    }
    const { server } = renderHttpApp({
      url: `/manifests/${id}`,
      routes: {
        'GET /api/me': { json: fx.signedInJson },
        'GET /api/publishing': { json: fx.deliveryStatusJson },
        'GET /api/languages': { json: [fx.languageJson] },
        'GET /api/languages/_states': { json: fx.languageStatesJson },
        'GET /api/content-items': { json: [fx.contentItemJson] },
        [`GET /api/manifests/${id}`]: { json: other },
        [`PATCH /api/manifests/${id}`]: { json: { ...other, name: 'Pilot renamed' } },
      },
    })
    const userType = await screen.findByLabelText('User type')
    expect(userType).toHaveDisplayValue('(unknown: teacher)')
    const name = screen.getByLabelText('Name / title')
    await userEvent.clear(name)
    await userEvent.type(name, 'Pilot renamed')
    await userEvent.click(screen.getByRole('button', { name: 'Save manifest' }))
    expect(await screen.findByText('Manifest saved')).toBeInTheDocument()
    const patch = server.calls.find((c) => c.method === 'PATCH')
    expect(patch?.body).toMatchObject({ name: 'Pilot renamed', entries: [{ userType: 'teacher' }] })
  })
})

describe('Against the CMS API over HTTP: engine and core uploads, resubmission and refusals (spec 003, T037)', () => {
  const storybook = {
    ...fx.reservedEngineJson,
    slug: 'storybook',
    engine: { ...fx.engineJson, slug: 'storybook', title: 'Story Book', hasCoreLevel: true },
  }
  const base = {
    'GET /api/me': { json: fx.signedInJson },
    'GET /api/publishing': { json: fx.deliveryStatusJson },
    'GET /api/languages': { json: [fx.languageJson] },
    'GET /api/languages/_states': { json: fx.languageStatesJson },
    'GET /api/engines': { json: [fx.engineJson, storybook.engine] },
    'GET /api/engine-slugs': { json: [fx.reservedEngineJson, storybook] },
    'GET /api/core-slugs': { json: [fx.coreSlugJson] },
  }
  const created = (kind: string) => ({ status: 201, json: { item: { ...fx.contentItemJson, kind }, autoAddedTo: null, deduped: false } })
  const zip = () => new File([new Uint8Array(3000)], 'pack.zip', { type: 'application/zip' })
  const card = async (name: string) => within(await screen.findByRole('region', { name }))

  it('uploads a new engine version to the server (US4 scenario 1)', async () => {
    const { server } = renderHttpApp({ url: '/upload', routes: { ...base, 'POST /api/content-items': created('engine') } })
    const engine = await card('Upload engine game ZIP')
    await userEvent.selectOptions(await engine.findByLabelText('Reserved engine slug'), 'wordgarden')
    await userEvent.upload(engine.getByLabelText('ZIP file'), zip())
    await userEvent.click(engine.getByRole('button', { name: 'Upload engine' }))
    expect(await screen.findByText('Engine uploaded (development)')).toBeInTheDocument()
    const upload = server.calls.find((c) => c.method === 'POST' && c.path === '/api/content-items')
    expect(upload?.form?.get('kind')).toBe('engine')
    expect(upload?.form?.get('engineSlug')).toBe('wordgarden')
  })

  it('uploads core content to the server (US4 scenario 1)', async () => {
    const { server } = renderHttpApp({ url: '/upload', routes: { ...base, 'POST /api/content-items': created('core') } })
    const core = await card('Upload core content ZIP')
    await userEvent.selectOptions(await core.findByLabelText('Initialized core-level engine'), 'storybook')
    await userEvent.selectOptions(core.getByLabelText('Reserved core slug'), 'the-lion')
    await userEvent.type(core.getByLabelText('Core title'), 'The Lion')
    await userEvent.upload(core.getByLabelText('ZIP file'), zip())
    await userEvent.click(core.getByRole('button', { name: 'Upload core content' }))
    expect(await screen.findByText('Core content uploaded (development)')).toBeInTheDocument()
    const upload = server.calls.find((c) => c.method === 'POST' && c.path === '/api/content-items')
    expect(upload?.form?.get('kind')).toBe('core')
    expect(upload?.form?.get('bookSlug')).toBe('the-lion')
    expect(upload?.form?.get('bookTitle')).toBe('The Lion')
  })

  it('resubmits with the same key after the connection dropped, so the server can replay it (US4 scenario 2)', async () => {
    const { server } = renderHttpApp({
      url: '/upload',
      routes: {
        ...base,
        'POST /api/content-items': [
          { reject: new TypeError('Failed to fetch') },
          { status: 200, json: { item: { ...fx.contentItemJson, kind: 'engine' }, autoAddedTo: null, deduped: true } },
        ],
      },
    })
    const engine = await card('Upload engine game ZIP')
    await userEvent.selectOptions(await engine.findByLabelText('Reserved engine slug'), 'wordgarden')
    await userEvent.upload(engine.getByLabelText('ZIP file'), zip())
    await userEvent.click(engine.getByRole('button', { name: 'Upload engine' }))
    expect(await screen.findByText("Can't reach the CMS server. Check your connection and try again.")).toBeInTheDocument()
    await userEvent.click(engine.getByRole('button', { name: 'Upload engine' }))
    expect(await screen.findByText('Engine uploaded (development)')).toBeInTheDocument()
    const keys = server.calls.filter((c) => c.method === 'POST' && c.path === '/api/content-items').map((c) => c.headers['idempotency-key'])
    expect(keys).toHaveLength(2)
    expect(keys[0]).toBe(keys[1])
  })

  it.each([
    ['too large', 413, 'PAYLOAD_TOO_LARGE', 'The file is over 200 MB'],
    ['not multipart', 415, 'UNSUPPORTED_MEDIA_TYPE', 'Uploads must be multipart/form-data'],
  ])('shows the refusal of an upload that is %s (US4 scenario 5)', async (_, status, code, message) => {
    renderHttpApp({ url: '/upload', routes: { ...base, 'POST /api/content-items': { status, json: fx.errorJson(code, message) } } })
    const engine = await card('Upload engine game ZIP')
    await userEvent.selectOptions(await engine.findByLabelText('Reserved engine slug'), 'wordgarden')
    await userEvent.upload(engine.getByLabelText('ZIP file'), zip())
    await userEvent.click(engine.getByRole('button', { name: 'Upload engine' }))
    expect(await screen.findByText(message)).toBeInTheDocument()
  })
})

describe('Theme (spec 004, US4)', () => {
  it('styles the app with the CMS theme, switching palettes with the OS color-scheme preference', async () => {
    renderApp({ url: '/languages', signedInAs: 'admin' })
    await screen.findByRole('heading', { name: 'Languages' })
    // Emotion inserts rules through the CSSOM, so read the style sheets' rules rather than the elements' text.
    const css = Array.from(document.styleSheets)
      .flatMap((sheet) => Array.from(sheet.cssRules, (rule) => rule.cssText))
      .join(' ')
    expect(css).toContain('@media (prefers-color-scheme: dark)')
    // Both palettes are emitted as CSS variables: the dark success color is there for the media query to switch to.
    expect(css.toLowerCase()).toContain('#6fd18f')
  })
})

