import { act, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { SessionExpiredError, type CmsApi } from '@/shared/api'
import { createMockApi } from '@/shared/api/mock/createMockApi'
import { defaultSeed } from '@/shared/api/mock/seed'

import { renderApp, renderAppWithApi } from '../test/renderApp'

describe('AppLayout: signing out (US3)', () => {
  it("says signing out failed, with the reason, and keeps me signed in on the same page", async () => {
    const { controls, router } = renderApp({ url: '/inventory', signedInAs: 'user' })
    await screen.findByRole('heading', { name: 'Content versions' })
    controls.failNextNetwork()
    await userEvent.click(screen.getByRole('button', { name: 'Sign out' }))
    expect(
      await screen.findByText("Couldn't sign out: Can't reach the CMS server. Check your connection and try again."),
    ).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/inventory')
    expect(within(screen.getByRole('region', { name: 'Account' })).getByText('editor@curiouslearning.org')).toBeInTheDocument()
  })

  it('announces the failure in the polite live region (SC-003)', async () => {
    const { controls } = renderApp({ url: '/inventory', signedInAs: 'user' })
    await screen.findByRole('heading', { name: 'Content versions' })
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
    await screen.findByRole('heading', { name: 'Content versions' })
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

describe('AppLayout: signed-in person and header (spec 015)', () => {
  it('shows who is signed in at the bottom of the sidebar, with their picture when they have one', async () => {
    const seed = defaultSeed()
    seed.session.user = { email: 'ada@curiouslearning.org', name: 'Ada', picture: 'https://example.org/ada.png', role: 'admin' }
    const { container } = renderApp({ url: '/languages', seed })
    const account = within(await screen.findByRole('region', { name: 'Account' }))
    expect(account.getByText('Ada')).toBeInTheDocument()
    expect(account.getByText('admin')).toBeInTheDocument()
    // The picture is decorative (the name says who it is), so it has no accessible name.
    expect(container.querySelector('img')).toHaveAttribute('src', 'https://example.org/ada.png')
    expect(container.querySelector('img')).toHaveAttribute('alt', '')
  })

  it('has a language picker in the top bar, English by default, kept across a reload (spec 007, US1)', async () => {
    window.localStorage.clear()
    const first = renderApp({ url: '/inventory', signedInAs: 'user' })
    const header = within(await screen.findByRole('banner'))
    const picker = await header.findByRole('combobox', { name: 'Language' })
    expect(picker).toHaveValue('en')
    await userEvent.selectOptions(picker, 'sw')
    first.unmount()
    renderApp({ url: '/inventory', signedInAs: 'user' })
    expect(await screen.findByRole('combobox', { name: 'Language' })).toHaveValue('sw')
    window.localStorage.clear()
  })

  it('shows initials, not a picture, when the person has none', async () => {
    const { container } = renderApp({ url: '/languages', signedInAs: 'user' })
    const account = within(await screen.findByRole('region', { name: 'Account' }))
    expect(account.getByText('editor@curiouslearning.org')).toBeInTheDocument()
    expect(account.getByText('E')).toBeInTheDocument()
    expect(container.querySelector('img')).toBeNull()
  })

  it('puts the page in main#main-content, after the top bar', async () => {
    const { container } = renderApp({ url: '/inventory', signedInAs: 'user' })
    const main = await screen.findByRole('main')
    expect(main).toHaveAttribute('id', 'main-content')
    const banner = screen.getByRole('banner')
    expect(banner.compareDocumentPosition(main) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(container.querySelectorAll('main')).toHaveLength(1)
  })

  it.each(['/inventory', '/languages', '/publish'])(
    'asks for no old delivery status and shows no delivery banner on %s (spec 044, US1)',
    async (url) => {
      const { api } = createMockApi({ signedInAs: 'user' })
      const status = jest.spyOn(api.publish, 'status')
      renderAppWithApi(api, { url })
      await screen.findByRole('heading', { level: 1 })
      await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 50))
      })
      expect(screen.queryByRole('region', { name: 'Delivery status' })).not.toBeInTheDocument()
      expect(status).not.toHaveBeenCalled()
    },
  )
})
