import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { useNavigate, type NavigateFunction } from 'react-router'

import { ConfirmContext, type Confirm } from './confirm-context'

/**
 * Unsaved edits (spec 077, US2): a page with edits it has not saved registers them here, so the sidebar, the
 * navigation drawer and the browser's Back and Forward ask "Discard your changes?" before leaving it.
 *
 * The app routes declaratively (spec 004, T039), so React Router's `useBlocker` (data router only) is not available.
 * Back is guarded with a history entry of our own instead (research R2): while edits are unsaved, a copy of the
 * current entry, marked `cmsUnsaved`, is pushed on top. Back then lands on the same page (the router sees the same
 * address and state, so nothing re-mounts) and the question is asked; Cancel puts the marked entry back, Discard goes
 * back once more. Saving removes the marked entry again.
 */

interface UnsavedEntry {
  /** The sentence shown under "Discard your changes?". */
  readonly description: string
}

export interface LeaveGuard {
  /** Whether a page has unsaved edits right now. */
  readonly unsaved: () => boolean
  /** Asks first if edits are unsaved; then goes to `to`. Resolves `false` when the person keeps their edits. */
  readonly leave: (to: string) => Promise<boolean>
}

interface Registry extends LeaveGuard {
  readonly register: (entry: UnsavedEntry | null) => void
}

const UnsavedChangesContext = createContext<Registry | null>(null)

const MARK = 'cmsUnsaved'

function isMarked(state: unknown): boolean {
  return typeof state === 'object' && state !== null && Object.getOwnPropertyDescriptor(state, MARK)?.value === true
}

function askToDiscard(confirm: Confirm, description: string): Promise<boolean> {
  return confirm({ title: 'Discard your changes?', description, confirmLabel: 'Discard', destructive: true })
}

/** Holds the page's unsaved edits for the signed-in shell. Needs a router and a `ConfirmProvider` above it. */
export function UnsavedChangesProvider({ children }: { readonly children: ReactNode }) {
  const confirm = useContext(ConfirmContext)
  const navigate = useNavigate()
  // `navigate` changes identity on every navigation in declarative mode; the registry reads the latest through refs.
  const latest = useRef<{ confirm: Confirm | null; navigate: NavigateFunction }>({ confirm, navigate })
  useEffect(() => {
    latest.current = { confirm, navigate }
  })
  const [registry] = useState<Registry>(() => {
    let entry: UnsavedEntry | null = null
    return {
      register: (next) => {
        entry = next
      },
      unsaved: () => entry !== null,
      leave: async (to) => {
        const { confirm: ask, navigate: go } = latest.current
        if (entry !== null && ask !== null) {
          if (!(await askToDiscard(ask, entry.description))) return false
          entry = null
        }
        // Leaving from the guard's own entry replaces it, so history keeps no duplicate of the page.
        await go(to, { replace: isMarked(window.history.state) })
        return true
      },
    }
  })
  return <UnsavedChangesContext.Provider value={registry}>{children}</UnsavedChangesContext.Provider>
}

const NO_GUARD: LeaveGuard = { unsaved: () => false, leave: () => Promise.resolve(true) }

/** For links that leave the page (the sidebar): ask first when edits are unsaved. Without a provider, never asks. */
export function useLeaveGuard(): LeaveGuard {
  return useContext(UnsavedChangesContext) ?? NO_GUARD
}

/**
 * Declares whether the page holds unsaved edits. While `dirty`, closing or reloading the tab gets the browser's own
 * prompt and, inside an `UnsavedChangesProvider`, the sidebar and browser Back ask "Discard your changes?" with
 * `description`.
 */
export function useUnsavedChanges(dirty: boolean, description: string): void {
  const registry = useContext(UnsavedChangesContext)
  const confirm = useContext(ConfirmContext)

  useEffect(() => {
    if (!dirty) return undefined
    const warn = (event: BeforeUnloadEvent) => event.preventDefault()
    window.addEventListener('beforeunload', warn)
    if (!registry || !confirm) return () => window.removeEventListener('beforeunload', warn)

    registry.register({ description })
    const current: unknown = window.history.state
    const marked = typeof current === 'object' && current !== null ? { ...current, [MARK]: true } : { [MARK]: true }
    window.history.pushState(marked, '', window.location.href)
    let leaving = false
    let asking = false
    let disposed = false
    const onPop = () => {
      if (leaving || asking) return
      asking = true
      void askToDiscard(confirm, description).then((discard) => {
        asking = false
        // The page went away meanwhile (Back pressed again): nothing left to guard.
        if (disposed) return
        if (discard) {
          leaving = true
          registry.register(null)
          window.history.back()
        } else {
          window.history.pushState(marked, '', window.location.href)
        }
      })
    }
    window.addEventListener('popstate', onPop)
    return () => {
      disposed = true
      window.removeEventListener('beforeunload', warn)
      window.removeEventListener('popstate', onPop)
      registry.register(null)
      // Saved while still on the page: drop the guard's entry (a same-address step the router does not notice).
      if (!leaving && isMarked(window.history.state)) window.history.back()
    }
  }, [dirty, description, registry, confirm])
}
