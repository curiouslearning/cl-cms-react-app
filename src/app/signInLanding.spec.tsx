import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { renderApp } from './test/renderApp'

const nav = () => screen.getByRole('navigation', { name: 'Sections' })

/** Where the next person lands after signing in (spec 005, US1 / D-1). */
describe('landing after sign-in (spec 005, T001)', () => {
  it('starts the next person on the default page after a deliberate sign-out (QA D-1)', async () => {
    const { router } = renderApp({ url: '/users', signedInAs: 'admin' })
    await screen.findByRole('heading', { level: 1, name: 'User Management' })
    await userEvent.click(screen.getByRole('button', { name: 'Sign out' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Sign in as user' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Languages' })).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/languages')
    expect(screen.queryByRole('heading', { name: 'Not authorized' })).not.toBeInTheDocument()
  })

  it('returns the same person to their page after their session expired', async () => {
    const { controls, router } = renderApp({ url: '/languages', signedInAs: 'user' })
    await screen.findByRole('heading', { level: 1, name: 'Languages' })
    controls.expireSession()
    await userEvent.click(within(nav()).getByRole('link', { name: 'Manifests' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Sign in as user' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Manifests' })).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/manifests')
  })

  it('starts someone else on the default page after another person’s session expired', async () => {
    const { controls, router } = renderApp({ url: '/languages', signedInAs: 'user' })
    await screen.findByRole('heading', { level: 1, name: 'Languages' })
    controls.expireSession()
    await userEvent.click(within(nav()).getByRole('link', { name: 'Manifests' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Sign in as contributor' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Languages' })).toBeInTheDocument()
    await waitFor(() => expect(router.state.location.pathname).toBe('/languages'))
  })

  it('still opens a bookmarked address after signing in (spec 001)', async () => {
    const { router } = renderApp({ url: '/manifests' })
    await userEvent.click(await screen.findByRole('button', { name: 'Sign in as user' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Manifests' })).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/manifests')
  })
})
