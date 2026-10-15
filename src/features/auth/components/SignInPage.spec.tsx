import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { createMockApi } from '@/shared/api/mock/createMockApi'
import { createHttpApi } from '@/shared/api/http/createHttpApi'
import { renderRoute } from '@/test/render'

import { SignInPage } from './SignInPage'

describe('SignInPage', () => {
  it('offers Google sign-in against the real server', async () => {
    const api = createHttpApi({ baseUrl: '' })
    const { controls } = createMockApi()
    renderRoute(<SignInPage />, { path: '/sign-in', api: { ...api, session: { ...api.session, getSession: () => Promise.resolve({ configured: true, user: null }) } }, controls })
    // The HTTP client's Google address is a placeholder until the API contract defines one (spec 003, mismatch 1).
    expect(await screen.findByRole('link', { name: 'Sign in with Google' })).toHaveAttribute('href', '/api/session/google')
    expect(screen.queryByRole('button', { name: /Sign in as/ })).not.toBeInTheDocument()
  })

  it('explains when Google sign-in is not configured', async () => {
    const api = createHttpApi({ baseUrl: '' })
    const { controls } = createMockApi()
    renderRoute(<SignInPage />, { path: '/sign-in', api: { ...api, session: { ...api.session, getSession: () => Promise.resolve({ configured: false, user: null }) } }, controls })
    expect(await screen.findByRole('note')).toHaveTextContent('Google sign-in is not configured')
    expect(screen.queryByRole('link', { name: 'Sign in with Google' })).not.toBeInTheDocument()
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
})
