import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter } from 'react-router'

import { createMockApi, SessionExpiredError, type CmsApi } from '@/shared/api'

import { App } from '../App'
import { createRoutes } from '../routes'
import { renderApp } from '../test/renderApp'

describe('AppLayout: signing out (US3)', () => {
  it("says signing out failed, with the reason, and keeps me signed in on the same page", async () => {
    const { controls, router } = renderApp({ url: '/inventory', signedInAs: 'user' })
    await screen.findByRole('heading', { name: 'Inventory' })
    controls.failNextNetwork()
    await userEvent.click(screen.getByRole('button', { name: 'Sign out' }))
    expect(
      await screen.findByText("Couldn't sign out: Can't reach the CMS server. Check your connection and try again."),
    ).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/inventory')
    expect(screen.getByText('editor@curiouslearning.org · user')).toBeInTheDocument()
  })

  it('signs out when I try again and it works', async () => {
    const { controls, router } = renderApp({ url: '/inventory', signedInAs: 'user' })
    await screen.findByRole('heading', { name: 'Inventory' })
    controls.failNext('Internal Server Error')
    await userEvent.click(screen.getByRole('button', { name: 'Sign out' }))
    expect(await screen.findByText("Couldn't sign out: Internal Server Error")).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Sign out' }))
    expect(await screen.findByRole('button', { name: 'Sign in as admin' })).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/sign-in')
  })

  it('returns to sign-in with the expired notice, and no failure message, when the session already ended', async () => {
    const { api: mock } = createMockApi({ signedInAs: 'admin' })
    const api: CmsApi = {
      ...mock,
      session: { ...mock.session, signOut: () => Promise.reject(new SessionExpiredError()) },
    }
    const router = createMemoryRouter(createRoutes(), { initialEntries: ['/languages'] })
    render(<App api={api} router={router} />)
    await screen.findByRole('heading', { name: 'Languages' })
    await userEvent.click(screen.getByRole('button', { name: 'Sign out' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Your session has expired. Sign in again to continue.')
    expect(router.state.location.pathname).toBe('/sign-in')
    expect(screen.queryByText(/Couldn't sign out/)).not.toBeInTheDocument()
  })
})
