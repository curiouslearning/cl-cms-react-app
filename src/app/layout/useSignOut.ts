import { useRef, useState } from 'react'

import { useSession } from '@/features/auth'
import { errorMessage, SessionExpiredError } from '@/shared/api'
import { useToast } from '@/shared/ui/toast-context'

/** The "Sign out" button's action and whether it is in flight, for the staff and the reviewer layouts. */
export function useSignOut(): { readonly signingOut: boolean; readonly signOut: () => void } {
  const { signOut } = useSession()
  const toast = useToast()
  // One sign-out at a time: a double click must not send two requests. The ref blocks at once; the state shows it.
  const inFlight = useRef(false)
  const [signingOut, setSigningOut] = useState(false)

  const run = async () => {
    if (inFlight.current) return
    inFlight.current = true
    setSigningOut(true)
    try {
      await signOut()
    } catch (error) {
      // An ended session already returns the person to sign-in with its own notice (FR-008).
      if (!(error instanceof SessionExpiredError)) toast.show(`Couldn't sign out: ${errorMessage(error)}`, 'error')
    } finally {
      inFlight.current = false
      setSigningOut(false)
    }
  }
  return { signingOut, signOut: () => void run() }
}
