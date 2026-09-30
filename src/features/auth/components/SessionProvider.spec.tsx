import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { ApiProvider, createMockApi, useApi, type CmsApi } from '@/shared/api'

import { useSession } from '../model/session-context'
import { SessionProvider } from './SessionProvider'

function Status() {
  const { state, signOut } = useSession()
  const api = useApi()
  return (
    <>
      <p>
        {state.status === 'signed-in'
          ? `signed in as ${state.user.email} (${state.user.role})`
          : state.status === 'signed-out'
            ? `signed out${state.expired ? ' (expired)' : ''}`
            : 'loading'}
      </p>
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
})
