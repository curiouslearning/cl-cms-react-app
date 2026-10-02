import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { SessionContext, type SessionContextValue, type SessionState } from './session-context'
import { ServerUnavailable } from './ServerUnavailable'

const renderWith = (state: SessionState, retry = jest.fn()) => {
  const value: SessionContextValue = { state, retry, accept: () => undefined, signOut: () => Promise.resolve() }
  render(
    <SessionContext.Provider value={value}>
      <ServerUnavailable />
    </SessionContext.Provider>,
  )
  return retry
}

describe('ServerUnavailable (US1)', () => {
  it('explains that the server cannot be reached, with the reason as an alert', () => {
    renderWith({ status: 'unavailable', message: 'Bad Gateway', retrying: false })
    expect(screen.getByRole('heading', { name: "Can't reach the CMS server" })).toBeInTheDocument()
    expect(screen.getByRole('alert')).toHaveTextContent('Bad Gateway')
    expect(screen.getByRole('status')).toHaveTextContent('')
  })

  it('retries on request', async () => {
    const retry = renderWith({ status: 'unavailable', message: 'Bad Gateway', retrying: false })
    await userEvent.click(screen.getByRole('button', { name: 'Retry' }))
    expect(retry).toHaveBeenCalledTimes(1)
  })

  it('says it is checking again while a retry runs', () => {
    renderWith({ status: 'unavailable', message: 'Bad Gateway', retrying: true })
    expect(screen.getByRole('status')).toHaveTextContent('Checking again…')
    expect(screen.getByRole('button', { name: 'Retry' })).toHaveAttribute('aria-disabled', 'true')
  })

  it('renders nothing for any other session state', () => {
    const { container } = render(
      <SessionContext.Provider
        value={{ state: { status: 'loading' }, retry: () => undefined, accept: () => undefined, signOut: () => Promise.resolve() }}
      >
        <ServerUnavailable />
      </SessionContext.Provider>,
    )
    expect(container).toBeEmptyDOMElement()
  })
})
