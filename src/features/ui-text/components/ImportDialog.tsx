import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useId, useState, type ChangeEvent, type ReactNode } from 'react'

import { errorMessage, useApi, type UiTextImport, type UiTextStrings } from '@/shared/api'
import { Button } from '@/shared/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/shared/ui/dialog'
import { Input } from '@/shared/ui/input'
import { Label } from '@/shared/ui/label'
import { Code, ErrorText, Field, Muted } from '@/shared/ui/layout'
import { useToast } from '@/shared/ui/toast-context'

import { count, parseStrings, readText, SOURCE_LANGUAGE } from '../model/uiText'
import { ExactText } from './ExactText'

export interface ImportDialogProps {
  readonly onClose: () => void
  /** The import was applied: the list reloads. */
  readonly onImported: () => void
}

type Busy = 'reading' | 'importing' | null

/**
 * Import the parent app's English file (Git Issue #43): choose `en.json`, see what it would add, change and leave
 * (the API's preview writes nothing), then import. Strings the file lacks are kept (PIN P3).
 */
export function ImportDialog({ onClose, onImported }: ImportDialogProps) {
  const api = useApi()
  const toast = useToast()
  const id = useId()
  const [file, setFile] = useState<{ readonly name: string; readonly strings: UiTextStrings } | null>(null)
  const [preview, setPreview] = useState<UiTextImport | null>(null)
  const [busy, setBusy] = useState<Busy>(null)
  const [problem, setProblem] = useState<string | null>(null)

  const pick = async (event: ChangeEvent<HTMLInputElement>) => {
    const chosen = event.target.files?.[0]
    if (!chosen || busy) return
    setFile(null)
    setPreview(null)
    setProblem(null)
    setBusy('reading')
    try {
      const strings = parseStrings(await readText(chosen))
      const report = await api.uiTexts.previewImport(strings)
      setFile({ name: chosen.name, strings })
      setPreview(report)
    } catch (error) {
      setProblem(errorMessage(error))
    } finally {
      setBusy(null)
    }
  }

  const apply = async () => {
    if (!file || busy) return
    setProblem(null)
    setBusy('importing')
    try {
      const done = await api.uiTexts.importStrings(file.strings)
      toast.show(`Imported: ${String(done.added.length)} new, ${String(done.changed.length)} changed`)
      onImported()
      onClose()
    } catch (error) {
      setProblem(errorMessage(error))
      setBusy(null)
    }
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !busy) onClose()
      }}
    >
      <DialogContent dismissOnBackdrop={false} showCloseButton={!busy}>
        <DialogHeader>
          <DialogTitle>Import the English file</DialogTitle>
          <DialogDescription>
            Choose the parent app’s English file (en.json). You’ll see what it adds and changes before anything is saved.
          </DialogDescription>
        </DialogHeader>
        <Field>
          <Label htmlFor={`${id}-file`}>English file</Label>
          <Input
            id={`${id}-file`}
            type="file"
            accept=".json,application/json"
            aria-describedby={problem ? `${id}-problem` : undefined}
            aria-invalid={problem ? true : undefined}
            onClick={(event) => {
              // Lets the same file be chosen again after a fix, while the chosen file's name stays shown.
              event.currentTarget.value = ''
            }}
            onChange={(event) => void pick(event)}
          />
        </Field>
        {busy === 'reading' ? (
          <Muted>
            <span role="status">Checking the file…</span>
          </Muted>
        ) : null}
        {problem ? <ErrorText id={`${id}-problem`}>{problem}</ErrorText> : null}
        {preview && file ? <Preview name={file.name} report={preview} /> : null}
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose} aria-disabled={busy !== null || undefined}>
            Cancel
          </Button>
          <Button type="button" onClick={() => void apply()} aria-disabled={!preview || busy !== null || undefined}>
            {busy === 'importing' ? 'Importing…' : 'Import'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function Preview({ name, report }: { readonly name: string; readonly report: UiTextImport }) {
  return (
    <Stack sx={{ gap: 1.5 }}>
      <Box role="status">
        <Typography variant="body2" sx={{ fontWeight: 600 }}>
          {name}: {count(report.total, 'string')}
        </Typography>
        <Typography variant="body2">
          {String(report.added.length)} new, {String(report.changed.length)} changed, {String(report.unchanged)} unchanged
          {report.notInFile.length > 0 ? `; ${String(report.notInFile.length)} in the CMS but not in the file (kept)` : ''}
        </Typography>
      </Box>
      {report.added.length > 0 ? (
        <KeyList label="New strings">
          {report.added.map((item) => (
            <li key={item.uiKey}>
              <Code>{item.uiKey}</Code> <ExactText lang={SOURCE_LANGUAGE} text={item.text} />
            </li>
          ))}
        </KeyList>
      ) : null}
      {report.changed.length > 0 ? (
        <KeyList label="Changed strings">
          {report.changed.map((item) => (
            <li key={item.uiKey}>
              <Code>{item.uiKey}</Code> <ExactText lang={SOURCE_LANGUAGE} text={item.from} /> → <ExactText lang={SOURCE_LANGUAGE} text={item.to} />
            </li>
          ))}
        </KeyList>
      ) : null}
      {report.notInFile.length > 0 ? (
        <KeyList label="Not in the file (kept)">
          {report.notInFile.map((item) => (
            <li key={item.uiKey}>
              <Code>{item.uiKey}</Code> <ExactText lang={SOURCE_LANGUAGE} text={item.text} />
            </li>
          ))}
        </KeyList>
      ) : null}
    </Stack>
  )
}

/** A titled, scrollable list; it takes focus, so keyboard users can scroll it. */
function KeyList({ label, children }: { readonly label: string; readonly children: ReactNode }) {
  const id = useId()
  return (
    <Stack sx={{ gap: 0.5 }}>
      <Typography component="h3" variant="subtitle2" id={id}>
        {label}
      </Typography>
      <Box
        role="region"
        aria-labelledby={id}
        tabIndex={0}
        sx={{ maxHeight: 180, overflow: 'auto', border: 1, borderColor: 'divider', borderRadius: 1, px: 1.5, typography: 'body2' }}
      >
        <Box component="ul" sx={{ m: 0, pl: 2, py: 1, display: 'grid', gap: 0.5 }}>
          {children}
        </Box>
      </Box>
    </Stack>
  )
}
