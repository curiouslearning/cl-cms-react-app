import { useCallback, useEffect, useRef, useState, type DependencyList } from 'react'

export type AsyncState<T> =
  | { readonly status: 'loading' }
  | { readonly status: 'error'; readonly error: unknown }
  | { readonly status: 'ready'; readonly data: T }

export type AsyncResult<T> = AsyncState<T> & {
  /** Fetches again, keeping the current data on screen until the new data arrives. */
  readonly reload: () => void
  /** Replaces the loaded data locally (e.g. after a mutation that returns the new value). */
  readonly setData: (update: (current: T) => T) => void
}

interface Settled<T> {
  readonly deps: DependencyList
  readonly state: AsyncState<T>
}

const LOADING = { status: 'loading' } as const

function sameDeps(a: DependencyList, b: DependencyList): boolean {
  return a.length === b.length && a.every((value, i) => Object.is(value, b[i]))
}

/**
 * Runs `load` on mount and whenever `deps` change (showing the loading state again). Stale responses are ignored,
 * so the latest request wins.
 */
export function useAsync<T>(load: () => Promise<T>, deps: DependencyList): AsyncResult<T> {
  const [settled, setSettled] = useState<Settled<T> | null>(null)
  const [generation, setGeneration] = useState(0)
  const loadRef = useRef(load)
  useEffect(() => {
    loadRef.current = load
  })

  useEffect(() => {
    let active = true
    loadRef.current().then(
      (data) => {
        if (active) setSettled({ deps, state: { status: 'ready', data } })
      },
      (error: unknown) => {
        if (active) setSettled({ deps, state: { status: 'error', error } })
      },
    )
    return () => {
      active = false
    }
    // The caller's deps decide when to refetch; `generation` forces a reload.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, generation])

  const reload = useCallback(() => setGeneration((g) => g + 1), [])
  const setData = useCallback((update: (current: T) => T) => {
    setSettled((current) =>
      current && current.state.status === 'ready'
        ? { deps: current.deps, state: { status: 'ready', data: update(current.state.data) } }
        : current,
    )
  }, [])

  const state: AsyncState<T> = settled && sameDeps(settled.deps, deps) ? settled.state : LOADING
  return { ...state, reload, setData }
}
