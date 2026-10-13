import { act, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { SessionExpiredError, type CmsApi } from '@/shared/api'
import { createMockApi } from '@/shared/api/mock/createMockApi'
import { defaultSeed } from '@/shared/api/mock/seed'

import { renderApp, renderAppWithApi } from '../test/renderApp'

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

  it('announces the failure in the polite live region (SC-003)', async () => {
    const { controls } = renderApp({ url: '/inventory', signedInAs: 'user' })
    await screen.findByRole('heading', { name: 'Inventory' })
    controls.failNext('Internal Server Error')
    await userEvent.click(screen.getByRole('button', { name: 'Sign out' }))
    const message = await screen.findByText("Couldn't sign out: Internal Server Error")
    expect(message.closest('[role="status"]')).toHaveAttribute('aria-live', 'polite')
  })

  it('sends one sign-out request however many times I press while it is in flight', async () => {
    const { api: mock } = createMockApi({ signedInAs: 'admin' })
    let finish: () => void = () => undefined
    const signOut = jest.fn(
      () =>
        new Promise<void>((resolve) => {
          finish = () => {
            void mock.session.signOut().then(resolve)
          }
        }),
    )
    const api: CmsApi = { ...mock, session: { ...mock.session, signOut } }
    renderAppWithApi(api, { url: '/languages' })
    await screen.findByRole('heading', { name: 'Languages' })
    const button = screen.getByRole('button', { name: 'Sign out' })
    await userEvent.click(button)
    await userEvent.click(button)
    await userEvent.dblClick(button)
    expect(signOut).toHaveBeenCalledTimes(1)
    expect(button).toHaveAttribute('aria-disabled', 'true')
    act(() => finish())
    expect(await screen.findByRole('button', { name: 'Sign in as admin' })).toBeInTheDocument()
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
    const { router } = renderAppWithApi(api, { url: '/languages' })
    await screen.findByRole('heading', { name: 'Languages' })
    await userEvent.click(screen.getByRole('button', { name: 'Sign out' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Your session has expired. Sign in again to continue.')
    expect(router.state.location.pathname).toBe('/sign-in')
    expect(screen.queryByText(/Couldn't sign out/)).not.toBeInTheDocument()
  })
})

describe('AppLayout: header', () => {
  it('shows who is signed in, with their picture when they have one', async () => {
    const seed = defaultSeed()
    seed.session.user = { email: 'ada@curiouslearning.org', name: 'Ada', picture: 'https://example.org/ada.png', role: 'admin' }
    const { container } = renderApp({ url: '/languages', seed })
    expect(await screen.findByText('ada@curiouslearning.org · admin')).toBeInTheDocument()
    // The picture is decorative (the email says who it is), so it has no accessible name.
    expect(container.querySelector('header img')).toHaveAttribute('src', 'https://example.org/ada.png')
    expect(container.querySelector('header img')).toHaveAttribute('alt', '')
  })

  it('has a language picker in its upper right, English by default, kept across a reload (spec 007, US1)', async () => {
    window.localStorage.clear()
    const first = renderApp({ url: '/inventory', signedInAs: 'user' })
    const header = within(first.container.querySelector('header') ?? document.body)
    const picker = await header.findByRole('combobox', { name: 'Language' })
    expect(picker).toHaveValue('en')
    await userEvent.selectOptions(picker, 'sw')
    first.unmount()
    renderApp({ url: '/inventory', signedInAs: 'user' })
    expect(await screen.findByRole('combobox', { name: 'Language' })).toHaveValue('sw')
    window.localStorage.clear()
  })

  it('shows no picture when the person has none', async () => {
    const { container } = renderApp({ url: '/languages', signedInAs: 'user' })
    expect(await screen.findByText('editor@curiouslearning.org · user')).toBeInTheDocument()
    expect(container.querySelector('header img')).toBeNull()
  })
})

