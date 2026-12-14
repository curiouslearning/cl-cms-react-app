import { createContext, useContext, useEffect } from 'react'
import { useNavigate, type NavigateFunction } from 'react-router'

import { ConfirmContext, type Confirm } from './confirm-context'

/**
 * Unsaved edits (spec 077, US2): a page with edits it has not saved registers them here, so the sidebar, the
 * navigation drawer and the browser's Back and Forward ask "Discard your changes?" before leaving it.
 *
 * The app routes declaratively (spec 004, T039), so React Router's `useBlocker` (data router only) is not available.
 * Back is guarded with a history entry of our own instead (research R2): while edits are unsaved, a copy of the
 * current entry, marked `cmsUnsaved`, is pushed on top. Back then lands on the same page (the router sees the same
 * address and state, so nothing re-mounts), the marked entry is put back at once and the question is asked; Cancel
 * stays, Discard turns off the browser's own prompt and goes back past both entries (to the CMS home when Back has
 * nowhere to go). Saving removes the marked entry again. A page that moves on after saving or discarding uses the
 * guard's `go`, which replaces the marked entry so history keeps no duplicate of the page.
 */

export interface UnsavedEntry {
  /** The sentence shown under "Discard your changes?". */
  readonly description: string
}

export interface LeaveGuard {
  /** Whether a page has unsaved edits right now. */
  readonly unsaved: () => boolean
  /** Asks first if edits are unsaved; then goes to `to`. Resolves `false` when the person keeps their edits. */
  readonly leave: (to: string) => Promise<boolean>
  /** Goes to `to` without asking, replacing the guard's own entry when it is the current one (no duplicate in history). */
  readonly go: (to: string) => Promise<void>
}

export interface Registry extends LeaveGuard {
  readonly register: (entry: UnsavedEntry | null) => void
}

export const UnsavedChangesContext = createContext<Registry | null>(null)

export const MARK = 'cmsUnsaved'

/** Where Discard goes when Back has nowhere to go (the guarded page is the tab's first entry). */
const HOME = '/'
/** How long Discard waits for the popstate of its Back before taking that to mean there was nowhere to go. */
const NO_POP_MS = 1000

export function isMarked(state: unknown): boolean {
  return typeof state === 'object' && state !== null && Object.getOwnPropertyDescriptor(state, MARK)?.value === true
}

export function askToDiscard(confirm: Confirm, description: string): Promise<boolean> {
  return confirm({ title: 'Discard your changes?', description, confirmLabel: 'Discard', destructive: true })
}

/** Navigates to `to`; from the guard's own entry it replaces that entry, so Back does not land on the page twice. */
export async function goFrom(navigate: NavigateFunction, to: string): Promise<void> {
  await navigate(to, { replace: isMarked(window.history.state) })
}

/** For links that leave the page (the sidebar): ask first when edits are unsaved. Without a provider, never asks. */
export function useLeaveGuard(): LeaveGuard {
  const registry = useContext(UnsavedChangesContext)
  const navigate = useNavigate()
  return (
    registry ?? {
      unsaved: () => false,
      leave: async (to) => {
        await goFrom(navigate, to)
        return true
      },
      go: (to) => goFrom(navigate, to),
    }
  )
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
    // Already on a guard entry (a reload keeps `history.state`; Forward can step back onto one): reuse it, so Back always
    // lands on the page's own entry and Discard's two steps back leave the page.
    if (!isMarked(current)) window.history.pushState(marked, '', window.location.href)
    const href = window.location.href
    let leaving = false
    let asking = false
    let disposed = false
    let fallback: ReturnType<typeof setTimeout> | undefined
    const cancelFallback = () => clearTimeout(fallback)
    const onPop = () => {
      // Discard's own steps back: the fallback below decides whether they left the page.
      if (leaving) return
      // Put the marked entry back on every Back, before asking: a second Back while the question is open lands here
      // again instead of leaving the page (and its edits) behind the dialog.
      window.history.pushState(marked, '', window.location.href)
      if (asking) return
      asking = true
      void askToDiscard(confirm, description).then((discard) => {
        asking = false
        // The page went away meanwhile: nothing left to guard.
        if (disposed || !discard) return
        leaving = true
        registry.register(null)
        // The person has chosen to discard: no browser prompt on the way out, even when Back leaves the CMS.
        window.removeEventListener('beforeunload', warn)
        // Back past both the marked entry and the page's own.
        window.history.go(-2)
        // Still on this page a moment later (the tab's first entry, where Back goes nowhere, or an entry of the same page):
        // go to the CMS home instead. Leaving the page disposes this effect, which cancels it.
        fallback = setTimeout(() => {
          if (!disposed && window.location.href === href) void registry.go(HOME)
        }, NO_POP_MS)
      })
    }
    window.addEventListener('popstate', onPop)
    // Leaving the document starts with `beforeunload` and ends with `pagehide`; either cancels the fallback.
    window.addEventListener('beforeunload', cancelFallback)
    window.addEventListener('pagehide', cancelFallback)
    return () => {
      disposed = true
      cancelFallback()
      window.removeEventListener('beforeunload', cancelFallback)
      window.removeEventListener('pagehide', cancelFallback)
      window.removeEventListener('beforeunload', warn)
      window.removeEventListener('popstate', onPop)
      registry.register(null)
      // Saved while still on the page: drop the guard's entry (a same-address step the router does not notice).
      if (!leaving && isMarked(window.history.state)) window.history.back()
    }
  }, [dirty, description, registry, confirm])
}
