import { useRef, useState } from 'react'

import { errorMessage } from '@/shared/api'

/**
 * One action at a time for a form (spec 007, T023): `run` ignores a second call while one is pending, shows the
 * server's message when it fails, and clears it when the next attempt starts.
 */
export function useFormAction() {
  const inFlight = useRef(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const run = async (action: () => Promise<void>): Promise<void> => {
    if (inFlight.current) return
    inFlight.current = true
    setBusy(true)
    setError(null)
    try {
      await action()
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      inFlight.current = false
      setBusy(false)
    }
  }
  return { busy, error, setError, run }
}
