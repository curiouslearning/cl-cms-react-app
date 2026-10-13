import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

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
})
