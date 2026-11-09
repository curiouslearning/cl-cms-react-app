import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'

import { ApiProvider, LANGUAGE_STATES_PATH } from '@/shared/api'
import { createMockApi } from '@/shared/api/mock/createMockApi'

import { useStateMachine } from './useStateMachine'

function View() {
  const result = useStateMachine(LANGUAGE_STATES_PATH)
  return (
    <div>
      <p>{result.status === 'ready' ? result.data.states.map((s) => s.label).join(', ') : result.status}</p>
      <button type="button" onClick={result.reload}>
        Reload
      </button>
    </div>
  )
}

function Toggle() {
  const [shown, setShown] = useState(true)
  return (
    <>
      <button type="button" onClick={() => setShown((v) => !v)}>
        Toggle
      </button>
      {shown ? <View /> : null}
    </>
  )
}

describe('useStateMachine', () => {
  it('loads the config and asks the API once per session, however often it is read', async () => {
    const { api } = createMockApi({ signedInAs: 'user' })
    const get = jest.spyOn(api.stateMachines, 'get')
    render(
      <ApiProvider api={api}>
        <Toggle />
      </ApiProvider>,
    )
    expect(await screen.findByText('In setup, Active, Retired')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Toggle' }))
    await userEvent.click(screen.getByRole('button', { name: 'Toggle' }))
    expect(await screen.findByText('In setup, Active, Retired')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Reload' }))
    expect(await screen.findByText('In setup, Active, Retired')).toBeInTheDocument()
    expect(get).toHaveBeenCalledTimes(1)
  })

  it('does not keep a failed load: the next read asks again', async () => {
    const { api, controls } = createMockApi({ signedInAs: 'user' })
    controls.failNext('Boom')
    render(
      <ApiProvider api={api}>
        <View />
      </ApiProvider>,
    )
    expect(await screen.findByText('error')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Reload' }))
    expect(await screen.findByText('In setup, Active, Retired')).toBeInTheDocument()
  })
})
