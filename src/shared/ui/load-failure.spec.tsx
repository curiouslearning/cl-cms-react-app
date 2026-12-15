import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'

import { LoadFailure } from './load-failure'

describe('LoadFailure (spec 007, T026)', () => {
  it('announces the message and retries on request', async () => {
    const onRetry = jest.fn()
    render(<LoadFailure message="Database unavailable" onRetry={onRetry} />)
    expect(screen.getByRole('alert')).toHaveTextContent('Database unavailable')
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(onRetry).toHaveBeenCalledTimes(1)
  })

  it('names the retry after what it loads, keeping the visible words', () => {
    render(<LoadFailure message="x" onRetry={() => undefined} retryLabel="Try again to load the phonemes" />)
    expect(screen.getByRole('button', { name: 'Try again to load the phonemes' })).toHaveTextContent('Try again')
  })

  it('shows "Trying again…" while the retry is in flight and ignores more presses, then offers "Try again" again', async () => {
    let finish: () => void = () => undefined
    const onRetry = jest.fn(() => new Promise<void>((resolve) => (finish = resolve)))
    render(<LoadFailure message="Database unavailable" onRetry={onRetry} retryLabel="Try again loading the users" />)
    const button = screen.getByRole('button', { name: 'Try again loading the users' })
    await userEvent.click(button)
    expect(button).toHaveTextContent('Trying again…')
    expect(button).toHaveAttribute('aria-disabled', 'true')
    expect(button).toHaveFocus()
    await userEvent.click(button)
    expect(onRetry).toHaveBeenCalledTimes(1)
    // It failed again: the message stays, and the button can be pressed again.
    await act(async () => finish())
    expect(button).toHaveTextContent('Try again')
    expect(button).not.toHaveAttribute('aria-disabled')
  })

  it('moves focus to the main content when the content it retried arrives (its button had focus)', async () => {
    let finish: () => void = () => undefined
    function Section() {
      const [loaded, setLoaded] = useState(false)
      const retry = () =>
        new Promise<void>((resolve) => {
          finish = () => {
            setLoaded(true)
            resolve()
          }
        })
      return (
        <main id="main-content" tabIndex={-1}>
          <h1>Users</h1>
          {loaded ? <p>The users</p> : <LoadFailure message="Database unavailable" onRetry={retry} />}
        </main>
      )
    }
    render(<Section />)
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
    const focus = jest.spyOn(HTMLElement.prototype, 'focus')
    try {
      await act(async () => finish())
      expect(screen.getByText('The users')).toBeInTheDocument()
      expect(screen.getByRole('main')).toHaveFocus()
      // The page does not jump: the main content is focused where it is.
      expect(focus).toHaveBeenLastCalledWith({ preventScroll: true })
    } finally {
      focus.mockRestore()
    }
  })

  it.each(['dialog', 'alertdialog'])('leaves focus to the %s it sits in when the content arrives', async (role) => {
    let finish: () => void = () => undefined
    function Section() {
      const [loaded, setLoaded] = useState(false)
      const retry = () =>
        new Promise<void>((resolve) => {
          finish = () => {
            setLoaded(true)
            resolve()
          }
        })
      return (
        <main id="main-content" tabIndex={-1}>
          <div role={role} aria-label="Details">
            {loaded ? <p>The users</p> : <LoadFailure message="Database unavailable" onRetry={retry} />}
          </div>
        </main>
      )
    }
    render(<Section />)
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
    await act(async () => finish())
    expect(screen.getByText('The users')).toBeInTheDocument()
    expect(screen.getByRole('main')).not.toHaveFocus()
  })

  it('leaves focus alone when the content arrives while focus is elsewhere', async () => {
    let finish: () => void = () => undefined
    function Section() {
      const [loaded, setLoaded] = useState(false)
      const retry = () =>
        new Promise<void>((resolve) => {
          finish = () => {
            setLoaded(true)
            resolve()
          }
        })
      return (
        <main id="main-content" tabIndex={-1}>
          <input aria-label="Search" />
          {loaded ? <p>The users</p> : <LoadFailure message="Database unavailable" onRetry={retry} />}
        </main>
      )
    }
    render(<Section />)
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
    await userEvent.click(screen.getByRole('textbox', { name: 'Search' }))
    await act(async () => finish())
    expect(screen.getByRole('textbox', { name: 'Search' })).toHaveFocus()
  })
})
