import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ComponentType } from 'react'

import { tabTo } from '@/test/keyboard'

import { reloadPage } from './pages/reload'
import { prefetch } from './prefetch'
import { renderApp } from './test/renderApp'

jest.mock('./pages/reload', () => ({ reloadPage: jest.fn() }))
// Spied on, so the sign-in page's download hint can be checked (spec 010); without a build it does nothing anyway.
jest.mock('./prefetch', () => ({ ...jest.requireActual<object>('./prefetch'), prefetch: jest.fn() }))

// The section-level and page-level error boundaries wired in routes.tsx (US2). Three sections are replaced:
// - MCP tokens: its code "fails to download" (the dynamic import rejects, as a browser does);
// - Inventory: crashes while rendering whenever `mockInventoryCrash` is set;
// - the sign-in page: crashes whenever `mockSignInCrash` is set (a failure outside any section).
let mockInventoryCrash: Error | null = null
let mockSignInCrash: Error | null = null

jest.mock('@/features/tokens', () => {
  throw new TypeError('Failed to fetch dynamically imported module: https://cms.example/assets/tokens-CLvjc1gL.js')
})

jest.mock('@/features/inventory', () => {
  const actual = jest.requireActual<{ InventoryPage: ComponentType }>('@/features/inventory')
  return {
    InventoryPage: function CrashingInventoryPage() {
      if (mockInventoryCrash) throw mockInventoryCrash
      return <actual.InventoryPage />
    },
  }
})

jest.mock('@/features/auth', () => {
  const actual = jest.requireActual<{ SignInPage: ComponentType<{ onGoogleOffered?: () => void }> }>('@/features/auth')
  return {
    ...actual,
    SignInPage: function CrashingSignInPage(props: { onGoogleOffered?: () => void }) {
      if (mockSignInCrash) throw mockSignInCrash
      return <actual.SignInPage {...props} />
    },
  }
})

const nav = () => screen.getByRole('navigation', { name: 'Sections' })

describe('Route error boundaries (US2)', () => {
  beforeEach(() => {
    jest.mocked(reloadPage).mockClear()
    mockInventoryCrash = null
    mockSignInCrash = null
    // React and the router report caught errors on the console; keep the output readable.
    jest.spyOn(console, 'error').mockImplementation(() => undefined)
    jest.spyOn(console, 'warn').mockImplementation(() => undefined)
  })
  afterEach(() => jest.restoreAllMocks())

  it('keeps the header and navigation when a section cannot be downloaded, offering a reload', async () => {
    renderApp({ url: '/tokens', signedInAs: 'user' })
    expect(await screen.findByRole('heading', { name: "This section couldn't be loaded" })).toBeInTheDocument()
    expect(screen.getByRole('alert')).toHaveTextContent('A newer version of the CMS may have been released')
    expect(screen.getByRole('button', { name: 'Reload page' })).toBeInTheDocument()
    expect(within(nav()).getByRole('link', { name: 'MCP & developer tools' })).toHaveAttribute('aria-current', 'page')
    expect(screen.getByRole('button', { name: 'Sign out' })).toBeInTheDocument()
  })

  it('keeps the header and navigation when a section crashes, with its message, Try again and Reload page', async () => {
    mockInventoryCrash = new TypeError("Cannot read properties of undefined (reading 'map')")
    renderApp({ url: '/inventory', signedInAs: 'admin' })
    expect(
      await screen.findByRole('heading', { name: 'Something went wrong while showing this section' }),
    ).toBeInTheDocument()
    expect(screen.getByRole('alert')).toHaveTextContent("Cannot read properties of undefined (reading 'map')")
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Reload page' })).toBeInTheDocument()
    expect(nav()).toBeInTheDocument()
  })

  it('shows the section normally on Try again once the cause has gone away', async () => {
    mockInventoryCrash = new Error('Boom')
    const { router } = renderApp({ url: '/inventory', signedInAs: 'admin' })
    await screen.findByRole('heading', { name: 'Something went wrong while showing this section' })
    mockInventoryCrash = null
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByRole('heading', { name: 'Content versions' })).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/inventory')
  })

  it('shows another section normally when I choose it in the navigation', async () => {
    mockInventoryCrash = new Error('Boom')
    renderApp({ url: '/inventory', signedInAs: 'admin' })
    await screen.findByRole('heading', { name: 'Something went wrong while showing this section' })
    await userEvent.click(within(nav()).getByRole('link', { name: 'Languages' }))
    expect(await screen.findByRole('heading', { name: 'Languages' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Something went wrong while showing this section' })).not.toBeInTheDocument()
  })

  it('shows a full-page message with Reload page for a failure outside any section', async () => {
    mockSignInCrash = new Error('Sign-in broke')
    renderApp({ url: '/sign-in' })
    expect(await screen.findByRole('heading', { name: 'Something went wrong' })).toBeInTheDocument()
    expect(screen.getByRole('alert')).toHaveTextContent('Sign-in broke')
    expect(screen.getByRole('button', { name: 'Reload page' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Try again' })).not.toBeInTheDocument()
  })

  it('offers its actions to the keyboard (US4 scenario 7)', async () => {
    const user = userEvent.setup()
    mockInventoryCrash = new Error('Boom')
    renderApp({ url: '/inventory', signedInAs: 'admin' })
    await screen.findByRole('heading', { name: 'Something went wrong while showing this section' })
    await tabTo(user, screen.getByRole('button', { name: 'Reload page' }))
    await user.keyboard('{Enter}')
    expect(reloadPage).toHaveBeenCalledTimes(1)
    mockInventoryCrash = null
    await tabTo(user, screen.getByRole('button', { name: 'Try again' }), { shift: true })
    await user.keyboard('{Enter}')
    expect(await screen.findByRole('heading', { name: 'Content versions' })).toBeInTheDocument()
  })
})

describe('Google sign-in download hint (spec 010, FR-009, research R3)', () => {
  beforeEach(() => jest.mocked(prefetch).mockClear())

  it('hints the Firebase SDK while a Firebase server’s sign-in page offers Google', async () => {
    renderApp({ url: '/sign-in', provider: 'firebase' })
    await screen.findByRole('button', { name: 'Sign in with Google' })
    await waitFor(() => expect(prefetch).toHaveBeenCalledWith(['google-sign-in']))
  })

  it('still hints the signed-in person’s likely-next sections from the shell (spec 004, T041)', async () => {
    renderApp({ url: '/languages', signedInAs: 'user' })
    await screen.findByRole('heading', { level: 1, name: 'Languages' })
    await waitFor(() => expect(prefetch).toHaveBeenCalledWith(expect.arrayContaining(['confirm', '/languages'])))
  })

  it('hints nothing for the role picker', async () => {
    renderApp({ url: '/sign-in' })
    await screen.findByRole('button', { name: 'Sign in as admin' })
    expect(prefetch).not.toHaveBeenCalledWith(['google-sign-in'])
  })
})
