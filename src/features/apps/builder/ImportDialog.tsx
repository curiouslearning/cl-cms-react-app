import FormControlLabel from '@mui/material/FormControlLabel'
import Radio from '@mui/material/Radio'
import RadioGroup from '@mui/material/RadioGroup'
import Stack from '@mui/material/Stack'
import { useId, useState, type ChangeEvent } from 'react'

import { errorMessage, useApi, type App, type ImportResult, type JsonObject } from '@/shared/api'
import { schemaUrlFor } from '@/shared/api/schemaUrl'
import { fileText } from '@/shared/lib/fileText'
import { Button } from '@/shared/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/shared/ui/dialog'
import { Input } from '@/shared/ui/input'
import { Label } from '@/shared/ui/label'
import { ErrorText, Field, Muted } from '@/shared/ui/layout'

type From = 'upload' | 'app-url'

type Picked = { readonly ok: true; readonly schema: JsonObject; readonly name: string } | { readonly ok: false; readonly problem: string }

function isJsonObject(value: unknown): value is JsonObject {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** A JSON Schema file read in the browser: refused here when it isn't JSON or isn't an object (US3 scenario 4). */
function readFile(text: string, name: string): Picked {
  let value: unknown
  try {
    value = JSON.parse(text)
  } catch (error) {
    return { ok: false, problem: `The file isn't valid JSON: ${error instanceof Error ? error.message : String(error)}` }
  }
  if (!isJsonObject(value)) return { ok: false, problem: 'The schema must be a JSON object.' }
  return { ok: true, schema: value, name }
}

/**
 * Import a JSON Schema into the builder (spec 013, US3 scenarios 1, 2, 4): upload a file, or let the server fetch the
 * app's schema once (the address is shown first). The result opens in the builder; nothing is saved here.
 */
export function ImportDialog({
  app,
  open,
  onOpenChange,
  onImported,
}: {
  readonly app: Pick<App, 'id' | 'url'>
  readonly open: boolean
  readonly onOpenChange: (open: boolean) => void
  readonly onImported: (result: ImportResult) => void
}) {
  const id = useId()
  const api = useApi()
  const [from, setFrom] = useState<From>('upload')
  const [picked, setPicked] = useState<Picked | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const address = schemaUrlFor(app.url) ?? app.url

  const pick = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    setError(null)
    setPicked(file ? readFile(await fileText(file), file.name) : null)
  }

  const run = async () => {
    if (from === 'upload' && !picked?.ok) {
      setError(picked ? null : 'Choose a JSON Schema file first.')
      return
    }
    setBusy(true)
    setError(null)
    try {
      const result = await api.schemas.importSchema(app.id, from === 'upload' && picked?.ok ? { from: 'upload', schema: picked.schema } : { from: 'app-url' })
      onImported(result)
      onOpenChange(false)
    } catch (e) {
      // IMPORT_FAILED, SCHEMA_FETCH_FAILED: the server's message; the builder keeps its definition (scenario 4).
      setError(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Import a JSON Schema</DialogTitle>
          <DialogDescription>The schema is converted into the builder’s fields. Nothing is saved until you save a version.</DialogDescription>
        </DialogHeader>
        <Stack sx={{ gap: 1.5 }}>
          <RadioGroup aria-label="Import from" value={from} onChange={(event) => setFrom(event.target.value === 'app-url' ? 'app-url' : 'upload')}>
            <FormControlLabel value="upload" control={<Radio size="small" />} label="Upload a file" />
            <FormControlLabel value="app-url" control={<Radio size="small" />} label="Fetch once from the app URL" />
          </RadioGroup>
          {from === 'upload' ? (
            <Field>
              <Label htmlFor={`${id}-file`}>JSON Schema file</Label>
              <Input id={`${id}-file`} type="file" accept=".json,application/json" aria-describedby={`${id}-file-status`} onChange={(e) => void pick(e)} />
              {picked && !picked.ok ? <ErrorText id={`${id}-file-status`}>{picked.problem}</ErrorText> : <Muted id={`${id}-file-status`}>{picked?.ok ? `Chosen: ${picked.name}` : 'No file chosen yet.'}</Muted>}
            </Field>
          ) : (
            <Muted>The server fetches {address} once now; the CMS doesn’t fetch it again.</Muted>
          )}
          {error ? <ErrorText>{error}</ErrorText> : null}
        </Stack>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button aria-disabled={busy || undefined} onClick={busy ? undefined : () => void run()}>
            {busy ? 'Importing…' : 'Import'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
