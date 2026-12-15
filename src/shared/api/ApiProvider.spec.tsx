import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'

import { useApi, useSessionExpired } from './apiContext'
import { ApiProvider } from './ApiProvider'
import { createMockApi } from './mock/createMockApi'

function Probe() {
  const api = useApi()
  const [status, setStatus] = useState('idle')
  useSessionExpired(() => setStatus('expired'))
  const load = () => {
    api.languages.list().then(
      (langs) => setStatus(`loaded ${langs.length}`),
      () => undefined,
    )
  }
  return (
    <>
      <p>{status}</p>
      <button type="button" onClick={load}>
        Load
      </button>
    </>
  )
}

describe('ApiProvider', () => {
  it('gives components the API', async () => {
    const { api } = createMockApi({ signedInAs: 'user' })
    render(
      <ApiProvider api={api}>
        <Probe />
      </ApiProvider>,
    )
    await userEvent.click(screen.getByRole('button', { name: 'Load' }))
    expect(await screen.findByText('loaded 6')).toBeInTheDocument()
  })

  it('notifies listeners when any call reports an expired session', async () => {
    const { api, controls } = createMockApi({ signedInAs: 'user' })
    render(
      <ApiProvider api={api}>
        <Probe />
      </ApiProvider>,
    )
    controls.expireSession()
    await userEvent.click(screen.getByRole('button', { name: 'Load' }))
    await waitFor(() => expect(screen.getByText('expired')).toBeInTheDocument())
  })

  it('keeps synchronous helpers synchronous', () => {
    const { api } = createMockApi()
    function Url() {
      return <p>{useApi().content.iconUrl('item-001')}</p>
    }
    render(
      <ApiProvider api={api}>
        <Url />
      </ApiProvider>,
    )
    expect(screen.getByText(/^data:image\/svg\+xml,/)).toBeInTheDocument()
  })

  it('fails loudly outside the provider', () => {
    const spy = jest.spyOn(console, 'error').mockImplementation(() => undefined)
    expect(() => render(<Probe />)).toThrow('inside <ApiProvider>')
    spy.mockRestore()
  })
})
