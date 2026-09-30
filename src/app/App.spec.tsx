import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { renderApp } from './test/renderApp'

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
    await userEvent.click(await within(await screen.findByRole('navigation', { name: 'Sections' })).findByRole('link', { name: 'Inventory' }))
    expect(router.state.location.pathname).toBe('/inventory')
    expect(await screen.findByRole('heading', { name: 'Inventory' })).toBeInTheDocument()
    expect(within(nav()).getByRole('link', { name: 'Inventory' })).toHaveAttribute('aria-current', 'page')
    expect(within(nav()).getByRole('link', { name: 'Languages' })).not.toHaveAttribute('aria-current')
  })

  it('supports the browser back button', async () => {
    const { router } = renderApp({ url: '/languages', signedInAs: 'user' })
    await userEvent.click(await within(await screen.findByRole('navigation', { name: 'Sections' })).findByRole('link', { name: 'Inventory' }))
    await screen.findByRole('heading', { name: 'Inventory' })
    await router.navigate(-1)
    expect(await screen.findByRole('heading', { name: 'Languages' })).toBeInTheDocument()
  })

  it('hides User Management from non-admins and refuses its address', async () => {
    renderApp({ url: '/users', signedInAs: 'user' })
    expect(await screen.findByRole('heading', { name: 'Not authorized' })).toBeInTheDocument()
    expect(within(nav()).queryByRole('link', { name: 'User Management' })).not.toBeInTheDocument()
  })

  it('lists User Management for admins', async () => {
    renderApp({ url: '/users', signedInAs: 'admin' })
    expect(await screen.findByRole('heading', { name: 'User Management' })).toBeInTheDocument()
    expect(within(nav()).getByRole('link', { name: 'User Management' })).toBeInTheDocument()
  })

  it('shows "page not found" for unknown addresses', async () => {
    renderApp({ url: '/nowhere', signedInAs: 'contributor' })
    expect(await screen.findByRole('heading', { name: 'Page not found' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Go to the CMS home' })).toHaveAttribute('href', '/')
  })

  it('shows who is signed in and signs out to the sign-in screen', async () => {
    const { router } = renderApp({ url: '/publish', signedInAs: 'contributor' })
    expect(await screen.findByText('contributor@curiouslearning.org · contributor')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Sign out' }))
    expect(await screen.findByRole('button', { name: 'Sign in as admin' })).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/sign-in')
  })

  it('returns to sign-in with a notice when the session expires', async () => {
    const { controls, router } = renderApp({ url: '/inventory', signedInAs: 'admin' })
    await screen.findByRole('heading', { name: 'Inventory' })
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
