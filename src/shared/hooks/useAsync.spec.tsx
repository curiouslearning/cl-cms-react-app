import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'

import { useAsync } from './useAsync'

function deferred<T>() {
  let resolve: (value: T) => void = () => undefined
  let reject: (error: unknown) => void = () => undefined
  const promise = new Promise<T>((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}

function View({ load, id }: { load: (id: number) => Promise<string>; id: number }) {
  const result = useAsync(() => load(id), [id])
  return (
    <div>
      <p>
        {result.status === 'loading' ? 'Loading…' : result.status === 'error' ? `Error: ${String(result.error)}` : result.data}
      </p>
      <button type="button" onClick={result.reload}>
        Reload
      </button>
      <button type="button" onClick={() => result.setData((d) => d.toUpperCase())}>
        Shout
      </button>
    </div>
  )
}

describe('useAsync', () => {
  it('shows loading, then the data', async () => {
    const d = deferred<string>()
    render(<View load={() => d.promise} id={1} />)
    expect(screen.getByText('Loading…')).toBeInTheDocument()
    await act(async () => d.resolve('hello'))
    expect(screen.getByText('hello')).toBeInTheDocument()
  })

  it('reports errors', async () => {
    render(<View load={() => Promise.reject(new Error('nope'))} id={1} />)
    expect(await screen.findByText('Error: Error: nope')).toBeInTheDocument()
  })

  it('keeps the current data while reloading', async () => {
    let n = 0
    const next = deferred<string>()
    const load = () => {
      n += 1
      return n === 1 ? Promise.resolve('first') : next.promise
    }
    render(<View load={load} id={1} />)
    expect(await screen.findByText('first')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Reload' }))
    expect(screen.getByText('first')).toBeInTheDocument()
    await act(async () => next.resolve('second'))
    expect(screen.getByText('second')).toBeInTheDocument()
  })

  it('updates data locally', async () => {
    render(<View load={() => Promise.resolve('quiet')} id={1} />)
    await screen.findByText('quiet')
    await userEvent.click(screen.getByRole('button', { name: 'Shout' }))
    expect(screen.getByText('QUIET')).toBeInTheDocument()
  })

  it('refetches when deps change and ignores stale responses', async () => {
    const slow = deferred<string>()
    const load = (id: number) => (id === 1 ? slow.promise : Promise.resolve(`item ${id}`))
    function Switcher() {
      const [id, setId] = useState(1)
      return (
        <>
          <View load={load} id={id} />
          <button type="button" onClick={() => setId(2)}>
            Next
          </button>
        </>
      )
    }
    render(<Switcher />)
    await userEvent.click(screen.getByRole('button', { name: 'Next' }))
    expect(await screen.findByText('item 2')).toBeInTheDocument()
    await act(async () => slow.resolve('stale'))
    expect(screen.queryByText('stale')).not.toBeInTheDocument()
  })
})
