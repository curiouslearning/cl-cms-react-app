import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { ApiError, ApiProvider, NetworkError, SessionExpiredError, useApi, type CmsApi } from '@/shared/api'
import { createMockApi } from '@/shared/api/mock/createMockApi'

import { useSession } from './session-context'
import { SessionProvider } from './SessionProvider'

function Status() {
  const { state, signOut, retry } = useSession()
  const api = useApi()
  return (
    <>
      <p>
        {state.status === 'signed-in'
          ? `signed in as ${state.user.email} (${state.user.role})`
          : state.status === 'signed-out'
            ? `signed out${state.expired ? ' (expired)' : ''}`
            : state.status === 'unavailable'
              ? `unavailable: ${state.message}${state.retrying ? ' (retrying)' : ''}`
              : 'loading'}
      </p>
      <button type="button" onClick={retry}>
        Retry
      </button>
      <button type="button" onClick={() => void signOut()}>
        Sign out
      </button>
      <button type="button" onClick={() => void api.languages.list().catch(() => undefined)}>
        Load
      </button>
    </>
  )
}

const renderWith = (api: CmsApi) =>
  render(
    <ApiProvider api={api}>
      <SessionProvider>
        <Status />
      </SessionProvider>
    </ApiProvider>,
  )

describe('SessionProvider', () => {
  it('loads the current session', async () => {
    renderWith(createMockApi({ signedInAs: 'user' }).api)
    expect(screen.getByText('loading')).toBeInTheDocument()
    expect(await screen.findByText('signed in as editor@curiouslearning.org (user)')).toBeInTheDocument()
  })

  it('is signed out when there is no session', async () => {
    renderWith(createMockApi().api)
    expect(await screen.findByText('signed out')).toBeInTheDocument()
  })

  it('signs out', async () => {
    renderWith(createMockApi({ signedInAs: 'admin' }).api)
    await screen.findByText(/signed in/)
    await userEvent.click(screen.getByRole('button', { name: 'Sign out' }))
    expect(await screen.findByText('signed out')).toBeInTheDocument()
  })

  it('marks the session expired when any call reports it', async () => {
    const { api, controls } = createMockApi({ signedInAs: 'admin' })
    renderWith(api)
    await screen.findByText(/signed in/)
    controls.expireSession()
    await userEvent.click(screen.getByRole('button', { name: 'Load' }))
    expect(await screen.findByText('signed out (expired)')).toBeInTheDocument()
  })

  describe('telling "server unavailable" apart from "signed out" (US1, FR-001)', () => {
    /** The mock API with `getSession` replaced, to answer the start-up check in a chosen way. */
    const withSession = (getSession: CmsApi['session']['getSession']): CmsApi => {
      const { api } = createMockApi()
      return { ...api, session: { ...api.session, getSession } }
    }

    it('is unavailable, with the reason, when the server cannot be reached', async () => {
      const { api, controls } = createMockApi()
      controls.setOffline(true)
      renderWith(api)
      expect(
        await screen.findByText("unavailable: Can't reach the CMS server. Check your connection and try again."),
      ).toBeInTheDocument()
    })

    it('is unavailable when the server answers with an error', async () => {
      renderWith(withSession(() => Promise.reject(new ApiError('Internal Server Error', 500))))
      expect(await screen.findByText('unavailable: Internal Server Error')).toBeInTheDocument()
    })

    it('is unavailable for any other unexpected failure', async () => {
      renderWith(withSession(() => Promise.reject(new ApiError('Forbidden', 403))))
      expect(await screen.findByText('unavailable: Forbidden')).toBeInTheDocument()
    })

    it.each([
      ['null', null],
      ['an empty object', {}],
    ])('is unavailable, not signed out or stuck loading, when the answer is %s', async (_, answer) => {
      // A server can send anything; the typed signature is bypassed on purpose here.
      const getSession = jest.fn(() => Promise.resolve(answer)) as unknown as CmsApi['session']['getSession']
      renderWith(withSession(getSession))
      expect(
        await screen.findByText('unavailable: The CMS server sent an unexpected answer to the session check.'),
      ).toBeInTheDocument()
    })

    it('is unavailable when the request itself fails with a raw TypeError', async () => {
      renderWith(withSession(() => Promise.reject(new TypeError('Failed to fetch'))))
      expect(await screen.findByText('unavailable: Failed to fetch')).toBeInTheDocument()
    })

    it('is unavailable when the check rejects with nothing at all', async () => {
      // The point is a rejection without an Error.
      renderWith(withSession(() => Promise.reject(undefined)))
      expect(await screen.findByText('unavailable: Something went wrong')).toBeInTheDocument()
    })

    it('is signed out, without the expired notice, when the server says the session ended', async () => {
      renderWith(withSession(() => Promise.reject(new SessionExpiredError())))
      expect(await screen.findByText('signed out')).toBeInTheDocument()
    })

    it('checks again on retry and continues when the server is back', async () => {
      const { api, controls } = createMockApi({ signedInAs: 'admin' })
      controls.setOffline(true)
      renderWith(api)
      await screen.findByText(/^unavailable/)
      controls.setOffline(false)
      await userEvent.click(screen.getByRole('button', { name: 'Retry' }))
      expect(await screen.findByText('signed in as admin@curiouslearning.org (admin)')).toBeInTheDocument()
    })

    it('stays unavailable with the latest reason when the retry fails too', async () => {
      let calls = 0
      renderWith(
        withSession(() => {
          calls += 1
          return Promise.reject(calls === 1 ? new NetworkError() : new ApiError('Bad Gateway', 502))
        }),
      )
      await screen.findByText(/^unavailable: Can't reach/)
      await userEvent.click(screen.getByRole('button', { name: 'Retry' }))
      expect(await screen.findByText('unavailable: Bad Gateway')).toBeInTheDocument()
    })

    it('shows the retry in progress and ignores a second retry meanwhile', async () => {
      let calls = 0
      let answer: (info: { configured: boolean; user: null }) => void = () => undefined
      renderWith(
        withSession(() => {
          calls += 1
          if (calls === 1) return Promise.reject(new NetworkError())
          return new Promise((resolve) => {
            answer = resolve
          })
        }),
      )
      await screen.findByText(/^unavailable/)
      await userEvent.click(screen.getByRole('button', { name: 'Retry' }))
      expect(await screen.findByText(/\(retrying\)$/)).toBeInTheDocument()
      await userEvent.click(screen.getByRole('button', { name: 'Retry' }))
      expect(calls).toBe(2)
      act(() => answer({ configured: true, user: null }))
      expect(await screen.findByText('signed out')).toBeInTheDocument()
    })
  })
})
