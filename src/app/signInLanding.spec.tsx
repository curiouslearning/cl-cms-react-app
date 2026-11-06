import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { SessionExpiredError, type CmsApi } from '@/shared/api'
import { createMockApi } from '@/shared/api/mock/createMockApi'

import { renderApp, renderAppWithApi } from './test/renderApp'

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

  it('opens a bookmarked address after signing in with Google (spec 010, US1 scenario 3)', async () => {
    const { router } = renderApp({ url: '/manifests', provider: 'firebase' })
    await userEvent.click(await screen.findByRole('button', { name: 'Sign in with Google' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Manifests' })).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/manifests')
  })

  describe('with Google sign-in (spec 010, US3, D-1)', () => {
    it('ends the Google sign-in and starts the next account on the default page after a sign-out (scenarios 1–2)', async () => {
      const { controls, router } = renderApp({ url: '/users', provider: 'firebase' })
      await userEvent.click(await screen.findByRole('button', { name: 'Sign in with Google' }))
      await screen.findByRole('heading', { level: 1, name: 'User Management' })
      await userEvent.click(screen.getByRole('button', { name: 'Sign out' }))
      expect(controls.googleSignedIn).toBe(false)
      controls.nextGoogleSignIn({ email: 'editor@curiouslearning.org' })
      await userEvent.click(await screen.findByRole('button', { name: 'Sign in with Google' }))
      expect(await screen.findByRole('heading', { level: 1, name: 'Languages' })).toBeInTheDocument()
      expect(router.state.location.pathname).toBe('/languages')
      expect(screen.queryByRole('heading', { name: 'Not authorized' })).not.toBeInTheDocument()
    })

    it('returns the same account to its page after its session expired (scenario 3)', async () => {
      const { controls, router } = renderApp({ url: '/languages', provider: 'firebase' })
      controls.nextGoogleSignIn({ email: 'editor@curiouslearning.org' })
      await userEvent.click(await screen.findByRole('button', { name: 'Sign in with Google' }))
      await screen.findByRole('heading', { level: 1, name: 'Languages' })
      controls.expireSession()
      await userEvent.click(within(nav()).getByRole('link', { name: 'Manifests' }))
      controls.nextGoogleSignIn({ email: 'editor@curiouslearning.org' })
      await userEvent.click(await screen.findByRole('button', { name: 'Sign in with Google' }))
      expect(await screen.findByRole('heading', { level: 1, name: 'Manifests' })).toBeInTheDocument()
      expect(router.state.location.pathname).toBe('/manifests')
    })

    it('starts another account on the default page after someone else’s session expired (scenario 3)', async () => {
      const { controls, router } = renderApp({ url: '/languages', provider: 'firebase' })
      controls.nextGoogleSignIn({ email: 'editor@curiouslearning.org' })
      await userEvent.click(await screen.findByRole('button', { name: 'Sign in with Google' }))
      await screen.findByRole('heading', { level: 1, name: 'Languages' })
      controls.expireSession()
      await userEvent.click(within(nav()).getByRole('link', { name: 'Manifests' }))
      controls.nextGoogleSignIn({ email: 'contributor@curiouslearning.org' })
      await userEvent.click(await screen.findByRole('button', { name: 'Sign in with Google' }))
      expect(await screen.findByRole('heading', { level: 1, name: 'Languages' })).toBeInTheDocument()
      await waitFor(() => expect(router.state.location.pathname).toBe('/languages'))
    })
  })

  // Pages load several things at once, so a session that ended answers 401 to all of them (QA: User Management sends
  // 2 requests, Upload 3). Only the first 401 may record whose session it was (spec 005, T007).
  it.each([
    ['User Management (2 requests)', 'Users', 'User Management', '/users'],
    ['Upload (3 requests)', 'Upload content', 'Upload', '/upload'],
  ])('keeps the expired person through the concurrent 401s of %s: the same person returns', async (_, link, heading, path) => {
    const { controls, router } = renderApp({ url: '/languages', signedInAs: 'admin' })
    await screen.findByRole('heading', { level: 1, name: 'Languages' })
    controls.expireSession()
    // "Users" is under the collapsed "Advanced" group.
    if (link === 'Users') await userEvent.click(within(nav()).getByRole('button', { name: 'Advanced' }))
    await userEvent.click(within(nav()).getByRole('link', { name: link }))
    await userEvent.click(await screen.findByRole('button', { name: 'Sign in as admin' }))
    expect(await screen.findByRole('heading', { level: 1, name: heading })).toBeInTheDocument()
    expect(router.state.location.pathname).toBe(path)
  })

  it.each([
    ['User Management (2 requests)', 'Users'],
    ['Upload (3 requests)', 'Upload content'],
  ])('keeps the expired person through the concurrent 401s of %s: someone else starts afresh', async (_, link) => {
    const { controls, router } = renderApp({ url: '/languages', signedInAs: 'admin' })
    await screen.findByRole('heading', { level: 1, name: 'Languages' })
    controls.expireSession()
    // "Users" is under the collapsed "Advanced" group.
    if (link === 'Users') await userEvent.click(within(nav()).getByRole('button', { name: 'Advanced' }))
    await userEvent.click(within(nav()).getByRole('link', { name: link }))
    await userEvent.click(await screen.findByRole('button', { name: 'Sign in as contributor' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Languages' })).toBeInTheDocument()
    await waitFor(() => expect(router.state.location.pathname).toBe('/languages'))
    expect(screen.queryByRole('heading', { name: 'Not authorized' })).not.toBeInTheDocument()
  })

  it('keeps the next person signed in when a request from the previous session fails late with a 401 (T012)', async () => {
    const { api: mock } = createMockApi({ signedInAs: 'admin' })
    // The first languages request (the previous person's) hangs, then answers 401 after the next person signed in.
    const late: { fail?: (error: Error) => void } = {}
    let first = true
    const listWithCounts: CmsApi['languages']['listWithCounts'] = () => {
      if (!first) return mock.languages.listWithCounts()
      first = false
      return new Promise((_, reject) => {
        late.fail = reject
      })
    }
    const api: CmsApi = { ...mock, languages: { ...mock.languages, listWithCounts } }
    const { router } = renderAppWithApi(api, { url: '/languages' })
    await userEvent.click(await screen.findByRole('button', { name: 'Sign out' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Sign in as user' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Languages' })).toBeInTheDocument()

    const fail = late.fail
    if (!fail) throw new Error('the previous session never sent its languages request')
    await act(async () => {
      fail(new SessionExpiredError())
      await new Promise((resolve) => setTimeout(resolve, 50))
    })
    expect(screen.getByRole('button', { name: 'Sign out' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^Sign in as/ })).not.toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/languages')
  })
})
