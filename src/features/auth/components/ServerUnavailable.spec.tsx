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
  it('explains that the server cannot be reached, with a plain reason as an alert and the detail below', () => {
    renderWith({ status: 'unavailable', reason: 'not-responding', message: 'HTTP 502 (request r1)', retrying: false })
    expect(screen.getByRole('heading', { name: "Can't reach the CMS server" })).toBeInTheDocument()
    // A plain reason, announced at once; the technical detail in the small print (spec 005, US4).
    expect(screen.getByRole('alert')).toHaveTextContent("The CMS server isn't responding right now.")
    expect(screen.getByRole('alert')).not.toHaveTextContent('HTTP 502')
    expect(screen.getByText('Details: HTTP 502 (request r1)')).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent('')
  })

  it('retries on request', async () => {
    const retry = renderWith({ status: 'unavailable', reason: 'not-responding', message: 'HTTP 502 (request r1)', retrying: false })
    await userEvent.click(screen.getByRole('button', { name: 'Retry' }))
    expect(retry).toHaveBeenCalledTimes(1)
  })

  it('says it is checking again while a retry runs', () => {
    renderWith({ status: 'unavailable', reason: 'not-responding', message: 'HTTP 502 (request r1)', retrying: true })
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

  it('says each thing once when the server did not answer (QA, T009)', () => {
    renderWith({ status: 'unavailable', reason: 'no-answer', message: "Can't reach the CMS server. Check your connection and try again.", retrying: false })
    const text = document.body.textContent ?? ''
    expect(text.match(/Can't reach the CMS server/g)).toHaveLength(1)
    expect(text.match(/Check your connection/g)).toHaveLength(1)
    expect(screen.queryByText(/^Details:/)).not.toBeInTheDocument()
  })

  it.each([
    ['no-answer', "Can't reach the CMS server"],
    ['not-responding', "Can't reach the CMS server"],
    ['rate-limited', 'The CMS server is busy'],
    ['refused', 'The CMS server refused the session check'],
    ['server-error', "The CMS server couldn't check your session"],
    ['unexpected', "The CMS server couldn't check your session"],
  ] as const)('titles a %s outage "%s": it only says the server was unreachable when it was (QA, T013)', (reason, heading) => {
    renderWith({ status: 'unavailable', reason, message: 'detail', retrying: false })
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(heading)
    // The heading, the reason and the explanation never say the same thing twice.
    const text = document.body.textContent ?? ''
    expect(text.split(heading)).toHaveLength(2)
  })
})
