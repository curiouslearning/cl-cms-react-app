import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { SignInError, type SessionInfo } from '@/shared/api'
import { createMockApi } from '@/shared/api/mock/createMockApi'
import { createHttpApi } from '@/shared/api/http/createHttpApi'
import * as fx from '@/test/contractFixtures'
import { fakeFetch } from '@/test/fakeFetch'
import { renderRoute } from '@/test/render'
import { testGoogleSignIn } from '@/test/googleSignIn'

import { SignInPage } from './SignInPage'

describe('SignInPage', () => {
  it('offers Google sign-in against a Firebase server (spec 010)', async () => {
    const { fetch } = fakeFetch({ 'GET /api/me': { json: fx.firebaseSignedOutJson } })
    const api = createHttpApi({ baseUrl: '', fetch, googleSignIn: testGoogleSignIn })
    const { controls } = createMockApi()
    renderRoute(<SignInPage />, { path: '/sign-in', api, controls })
    expect(await screen.findByRole('button', { name: 'Sign in with Google' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Sign in as/ })).not.toBeInTheDocument()
  })

  it('says so when the server answers a Google sign-in without signing in (T017)', async () => {
    const { fetch } = fakeFetch({
      'GET /api/me': { json: fx.firebaseSignedOutJson },
      'POST /api/session': { status: 200, json: fx.firebaseSignedOutJson },
    })
    const api = createHttpApi({ baseUrl: '', fetch, googleSignIn: testGoogleSignIn })
    const { controls } = createMockApi()
    renderRoute(<SignInPage />, { path: '/sign-in', api, controls })
    await userEvent.click(await screen.findByRole('button', { name: 'Sign in with Google' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Sign-in failed: The CMS server sent an unexpected answer (not signed in). Try again.')
    expect(await screen.findByRole('button', { name: 'Sign in with Google' })).toBeEnabled()
  })

  it('explains when Google sign-in is not configured: a mock-auth server offers the role picker', async () => {
    const { fetch } = fakeFetch({ 'GET /api/me': { json: fx.signedOutJson } })
    const api = createHttpApi({ baseUrl: '', fetch, googleSignIn: testGoogleSignIn })
    const { controls } = createMockApi()
    renderRoute(<SignInPage />, { path: '/sign-in', api, controls })
    expect(await screen.findByRole('note')).toHaveTextContent('Google sign-in is not configured on this CMS server')
    expect(screen.getByRole('button', { name: 'Sign in as admin' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Sign in with Google' })).not.toBeInTheDocument()
  })

  it('lets you sign in as any role in mock mode', async () => {
    const { controls } = renderRoute(<SignInPage />, { path: '/sign-in' })
    await userEvent.click(await screen.findByRole('button', { name: 'Sign in as contributor' }))
    await waitFor(() => expect(controls.db.session.user?.role).toBe('contributor'))
  })

  it('shows an error when signing in fails', async () => {
    const { controls } = renderRoute(<SignInPage />, { path: '/sign-in' })
    const button = await screen.findByRole('button', { name: 'Sign in as admin' })
    controls.failNext('Sign-in service unavailable')
    await userEvent.click(button)
    expect(await screen.findByRole('alert')).toHaveTextContent('Sign-in service unavailable')
  })

  it('does not show the session-expired notice on a fresh sign-in', async () => {
    const mock = createMockApi({ signedInAs: 'user' })
    mock.controls.expireSession()
    renderRoute(<SignInPage />, { path: '/sign-in', ...mock })
    expect(await screen.findByRole('button', { name: 'Sign in as admin' })).toBeInTheDocument()
    expect(screen.queryByText(/session has expired/)).not.toBeInTheDocument()
  })

  describe('Google sign-in (spec 010)', () => {
    const google = () => screen.findByRole('button', { name: 'Sign in with Google' })
    const firebase = () => createMockApi({ provider: 'firebase' })

    it('offers Google sign-in and no role picker for a Firebase server (US1 scenario 1)', async () => {
      renderRoute(<SignInPage />, { path: '/sign-in', ...firebase() })
      expect(await google()).toBeEnabled()
      expect(screen.queryByRole('button', { name: /Sign in as/ })).not.toBeInTheDocument()
      expect(screen.queryByRole('note')).not.toBeInTheDocument()
    })

    it('keeps the role picker for a mock-auth server (US1 scenario 5)', async () => {
      renderRoute(<SignInPage />, { path: '/sign-in' })
      expect(await screen.findByRole('button', { name: 'Sign in as admin' })).toBeInTheDocument()
      expect(screen.queryByRole('button', { name: 'Sign in with Google' })).not.toBeInTheDocument()
    })

    it('signs in with the chosen Google account and the role the server reports (US1 scenario 3)', async () => {
      const mock = firebase()
      mock.controls.nextGoogleSignIn({ email: 'contributor@curiouslearning.org' })
      renderRoute(<SignInPage />, { path: '/sign-in', ...mock })
      await userEvent.click(await google())
      await waitFor(() => expect(mock.controls.db.session.user).toMatchObject({ email: 'contributor@curiouslearning.org', role: 'contributor' }))
      expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    })

    it('shows that sign-in is under way and runs one sign-in at a time (US1 scenario 4, double click)', async () => {
      const mock = firebase()
      let finish: (info: SessionInfo) => void = () => undefined
      const signIn = jest.fn(() => new Promise<SessionInfo>((resolve) => (finish = resolve)))
      const api = { ...mock.api, session: { ...mock.api.session, signIn: { kind: 'google' as const, signIn } } }
      renderRoute(<SignInPage />, { path: '/sign-in', api, controls: mock.controls })
      const button = await google()
      await userEvent.dblClick(button)
      const busy = screen.getByRole('button', { name: 'Signing in…' })
      expect(busy).toHaveAttribute('aria-disabled', 'true')
      expect(busy).toHaveAttribute('aria-busy', 'true')
      expect(signIn).toHaveBeenCalledTimes(1)
      finish({ configured: true, user: null })
      expect(await google()).toBeEnabled()
    })

    it('keeps keyboard focus on the button while signing in and after a failure (QA round 1, T011)', async () => {
      const mock = firebase()
      let fail: (error: unknown) => void = () => undefined
      const signIn = jest.fn(() => new Promise<SessionInfo>((_resolve, reject) => (fail = reject)))
      const api = { ...mock.api, session: { ...mock.api.session, signIn: { kind: 'google' as const, signIn } } }
      renderRoute(<SignInPage />, { path: '/sign-in', api, controls: mock.controls })
      const button = await google()
      button.focus()
      await userEvent.keyboard('{Enter}')
      const busy = screen.getByRole('button', { name: 'Signing in…' })
      // Browsers blur a disabled element (jsdom doesn't), so the busy button must stay enabled and only aria-disabled.
      expect(busy).toBeEnabled()
      expect(busy).toHaveAttribute('aria-disabled', 'true')
      expect(busy).toHaveFocus()
      await userEvent.keyboard('{Enter}')
      expect(signIn).toHaveBeenCalledTimes(1)
      fail(new SignInError('cancelled', 'x'))
      await screen.findByRole('alert')
      expect(await google()).toHaveFocus()
    })

    it('tells a person whose account is not allowed which email it was and how to get access (US2 scenario 1)', async () => {
      const mock = firebase()
      mock.controls.nextGoogleSignIn({ email: 'stranger@example.org' })
      renderRoute(<SignInPage />, { path: '/sign-in', ...mock })
      await userEvent.click(await google())
      const alert = await screen.findByRole('alert')
      expect(alert).toHaveTextContent("stranger@example.org isn't allowed in the CMS.")
      expect(alert).toHaveTextContent('ask a CMS admin to add this address under Users')
      expect(screen.getByRole('button', { name: 'Sign in with a different Google account' })).toBeEnabled()
      expect(mock.controls.db.session.user).toBeNull()
    })

    it('still explains a refusal when Google gave no email (edge case)', async () => {
      const mock = firebase()
      const signIn = () => Promise.reject(new SignInError('not-allowed', 'Forbidden', { status: 403 }))
      const api = { ...mock.api, session: { ...mock.api.session, signIn: { kind: 'google' as const, signIn } } }
      renderRoute(<SignInPage />, { path: '/sign-in', api, controls: mock.controls })
      await userEvent.click(await google())
      expect(await screen.findByRole('alert')).toHaveTextContent("This Google account isn't allowed in the CMS.")
    })

    it.each([
      ['a refused token (US2 scenario 2)', new SignInError('rejected', 'x', { status: 401 }), "Google sign-in couldn't be verified. Try again."],
      ['a server that cannot check sign-ins (US2 scenario 7)', new SignInError('unavailable', 'x', { status: 503 }), 'Google sign-in is temporarily unavailable on the CMS server. Try again in a moment.'],
      ['a closed window (US2 scenario 3)', new SignInError('cancelled', 'x'), 'Sign-in was cancelled: the Google window was closed before you finished. Try again.'],
      ['a blocked window (US2 scenario 4)', new SignInError('popup-blocked', 'x'), 'Your browser blocked the Google sign-in window. Allow pop-ups for this site, then try again.'],
      ['a network failure (US2 scenario 5)', new SignInError('network', 'x'), "Can't reach Google sign-in or the CMS server. Check your connection and try again."],
      ['a rate limit (edge case)', new SignInError('failed', 'Too many requests. Try again in 30 s.', { status: 429 }), 'Sign-in failed: Too many requests. Try again in 30 s.'],
    ])('explains %s and keeps Google sign-in available', async (_name, failure, message) => {
      const mock = firebase()
      const signIn = () => Promise.reject(failure)
      const api = { ...mock.api, session: { ...mock.api.session, signIn: { kind: 'google' as const, signIn } } }
      renderRoute(<SignInPage />, { path: '/sign-in', api, controls: mock.controls })
      await userEvent.click(await google())
      expect(await screen.findByRole('alert')).toHaveTextContent(message)
      expect(screen.queryByText(/session has expired/)).not.toBeInTheDocument()
      expect(await google()).toBeEnabled()
    })

    it('starts afresh on retry, and a successful retry clears the message (US2 scenario 6)', async () => {
      const mock = firebase()
      mock.controls.nextGoogleSignIn({ failure: 'cancelled' })
      renderRoute(<SignInPage />, { path: '/sign-in', ...mock })
      await userEvent.click(await google())
      expect(await screen.findByRole('alert')).toHaveTextContent('Sign-in was cancelled')
      await userEvent.click(await google())
      await waitFor(() => expect(mock.controls.db.session.user?.role).toBe('admin'))
      expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    })

    it('asks once for the early download of Google sign-in, only when it is offered (FR-009)', async () => {
      const offered = jest.fn()
      const first = renderRoute(<SignInPage onGoogleOffered={offered} />, { path: '/sign-in', ...firebase() })
      await google()
      expect(offered).toHaveBeenCalledTimes(1)
      first.unmount()

      const notOffered = jest.fn()
      renderRoute(<SignInPage onGoogleOffered={notOffered} />, { path: '/sign-in' })
      await screen.findByRole('button', { name: 'Sign in as admin' })
      expect(notOffered).not.toHaveBeenCalled()
    })
  })
})
