import { useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { useNavigate, type NavigateFunction } from 'react-router'

import { ConfirmContext, type Confirm } from './confirm-context'
import { askToDiscard, isMarked, UnsavedChangesContext, type Registry, type UnsavedEntry } from './unsaved-changes-context'

/** The provider of the unsaved-edits guard (spec 077, US2); the hooks are in `unsaved-changes-context.ts`. */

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
