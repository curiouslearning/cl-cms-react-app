import { useCallback, useEffect, useRef, useState, type DependencyList } from 'react'

export type AsyncState<T> =
  | { readonly status: 'loading' }
  | { readonly status: 'error'; readonly error: unknown }
  | { readonly status: 'ready'; readonly data: T }

export type AsyncResult<T> = AsyncState<T> & {
  /**
   * Fetches again, keeping the current data on screen until the new data arrives. The promise resolves once the new
   * data or error is in place (never rejects), so a "Try again" can show that it is working.
   */
  readonly reload: () => Promise<void>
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
  // The callers of `reload` waiting for the next load to settle.
  const waiting = useRef<(() => void)[]>([])

  useEffect(() => {
    let active = true
    const settle = (state: AsyncState<T>) => {
      if (!active) return
      setSettled({ deps, state })
      const done = waiting.current
      waiting.current = []
      done.forEach((resolve) => resolve())
    }
    loadRef.current().then(
      (data) => settle({ status: 'ready', data }),
      (error: unknown) => settle({ status: 'error', error }),
    )
    return () => {
      active = false
    }
    // The caller's deps decide when to refetch; `generation` forces a reload.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, generation])

  const reload = useCallback(
    () =>
      new Promise<void>((resolve) => {
        waiting.current.push(resolve)
        setGeneration((g) => g + 1)
      }),
    [],
  )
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
