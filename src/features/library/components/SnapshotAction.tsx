import Box from '@mui/material/Box'
import { useRef, useState } from 'react'

import { errorMessage, useApi, type CreatedSnapshot } from '@/shared/api'
import { Button } from '@/shared/ui/button'
import { ErrorText } from '@/shared/ui/layout'

export interface SnapshotActionProps {
  readonly languageCode: string
  /** A snapshot was created or confirmed unchanged: the latest id may have changed. */
  readonly onTaken: (snapshot: CreatedSnapshot) => void
}

const mono = (id: string) => (
  <Box component="span" sx={{ typography: 'mono' }}>
    {id}
  </Box>
)

/**
 * "Take snapshot" (spec 016, FR-030 to FR-032): records the language's library as it is. The answer's `unchanged` flag
 * decides the message, said in a polite status: "Snapshot <id> created" or "No changes since <id>". While it runs the
 * button is busy and the page stays usable; a failure shows its message and leaves the shown id alone.
 */
export function SnapshotAction({ languageCode, onTaken }: SnapshotActionProps) {
  const api = useApi()
  const inFlight = useRef(false)
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<CreatedSnapshot | null>(null)
  const [error, setError] = useState<string | null>(null)

  const take = async () => {
    if (inFlight.current) return
    inFlight.current = true
    setBusy(true)
    setError(null)
    try {
      const snapshot = await api.library.createSnapshot(languageCode)
      setResult(snapshot)
      onTaken(snapshot)
    } catch (e) {
      setResult(null)
      setError(errorMessage(e))
    } finally {
      inFlight.current = false
      setBusy(false)
    }
  }

  return (
    <>
      <Button variant="outline" aria-disabled={busy || undefined} onClick={() => void take()}>
        {busy ? 'Taking snapshot…' : 'Take snapshot'}
      </Button>
      <Box role="status" sx={{ typography: 'body2', color: 'text.secondary' }}>
        {result ? (result.unchanged ? <>No changes since {mono(result.id)}</> : <>Snapshot {mono(result.id)} created</>) : null}
      </Box>
      {error ? <ErrorText>{error}</ErrorText> : null}
    </>
  )
}
