import Box from '@mui/material/Box'
import { useEffect, useId, useRef, useState, type ChangeEvent } from 'react'

import { errorMessage } from '@/shared/api'
import { acceptFor, checkFile, playAudio, type MediaKind } from '@/shared/lib/media'

import { Button } from './button'
import { useConfirm } from './confirm-context'
import { ErrorText, Muted, Row } from './layout'
import { NoteField } from './note-field'
import { useToast } from './toast-context'

export interface MediaFileProps {
  readonly kind: MediaKind
  /** What the file is, for accessible names and messages, e.g. `image of "c"` or `audio of c (/k/)`. */
  readonly label: string
  /** Where to load the current file from; `null` when there is none. */
  readonly url: string | null
  /** Shows Upload/Replace and Remove; without it the file can only be viewed or played. */
  readonly editable: boolean
  /** A recording that is kept once uploaded (Git Issue 39: a letter's sounds): editors can add a note to the next one, and the removal says it is kept. */
  readonly kept?: boolean
  readonly onUpload: (file: File, note?: string) => Promise<void>
  readonly onRemove: () => Promise<void>
}

type Busy = 'uploading' | 'removing' | null

/**
 * One image or audio file (spec 007, research R7): a preview or a Play button, and for editors Upload/Replace (a
 * button that opens a file picker) and Remove (after a confirmation). A refused file, or a failed upload or removal,
 * is explained next to the controls; the current file stays.
 */
export function MediaFile({ kind, label, url, editable, kept = false, onUpload, onRemove }: MediaFileProps) {
  const confirm = useConfirm()
  const toast = useToast()
  const input = useRef<HTMLInputElement>(null)
  const uploadButton = useRef<HTMLButtonElement>(null)
  // After a removal the Remove button is gone: focus moves to Upload, in the effect after that render (T024).
  const focusUpload = useRef(false)
  useEffect(() => {
    if (!focusUpload.current) return
    focusUpload.current = false
    uploadButton.current?.focus()
  })
  const errorId = useId()
  const [busy, setBusy] = useState<Busy>(null)
  const [problem, setProblem] = useState<string | null>(null)
  const [note, setNote] = useState('')
  const has = url !== null

  const pick = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    // Lets the same file be picked again after a failure.
    event.target.value = ''
    if (!file || busy) return
    const refused = checkFile(file, kind)
    setProblem(refused)
    if (refused) return
    setBusy('uploading')
    try {
      await onUpload(file, note.trim() || undefined)
      // What was typed while it uploaded is for the next one.
      setNote((now) => (now === note ? '' : now))
    } catch (error) {
      setProblem(errorMessage(error))
    } finally {
      setBusy(null)
    }
  }

  const remove = async () => {
    if (busy) return
    const ok = await confirm({ title: `Remove the ${label}?`, ...(kept ? { description: 'The apps stop getting it. The recording is kept.' } : {}), confirmLabel: 'Remove', destructive: true })
    if (!ok) return
    setProblem(null)
    setBusy('removing')
    try {
      await onRemove()
      focusUpload.current = true
    } catch (error) {
      setProblem(errorMessage(error))
    } finally {
      setBusy(null)
    }
  }

  const play = async () => {
    if (!url) return
    try {
      await playAudio(url)
    } catch (error) {
      toast.show(`Couldn't play the ${label}: ${errorMessage(error)}`, 'error')
    }
  }

  return (
    <Box sx={{ display: 'grid', gap: 0.75 }}>
      <Row>
        {kind === 'image' ? (
          has ? (
            <Box
              component="img"
              src={url}
              alt={label}
              sx={{ width: 96, height: 96, objectFit: 'contain', border: 1, borderColor: 'divider', borderRadius: 1, bgcolor: 'background.paper' }}
            />
          ) : (
            <Muted>No image</Muted>
          )
        ) : has ? (
          <Button variant="outline" size="sm" aria-label={`Play ${label}`} onClick={() => void play()}>
            Play
          </Button>
        ) : (
          <Muted>No audio</Muted>
        )}
        {editable ? (
          <>
            <Button
              ref={uploadButton}
              variant="outline"
              size="sm"
              aria-label={`${has ? 'Replace' : 'Upload'} ${label}`}
              aria-disabled={busy !== null || undefined}
              aria-describedby={problem ? errorId : undefined}
              onClick={() => {
                if (!busy) input.current?.click()
              }}
            >
              {has ? 'Replace' : 'Upload'}
            </Button>
            {has ? (
              <Button variant="ghost" size="sm" aria-label={`Remove ${label}`} aria-disabled={busy !== null || undefined} onClick={() => void remove()}>
                Remove
              </Button>
            ) : null}
            <input ref={input} type="file" hidden accept={acceptFor(kind)} aria-label={`Choose the ${label} file`} onChange={(e) => void pick(e)} />
          </>
        ) : null}
        {busy ? (
          <Muted>
            <span role="status">{busy === 'uploading' ? 'Uploading…' : 'Removing…'}</span>
          </Muted>
        ) : null}
      </Row>
      {editable && kept ? <NoteField label={`Note about the ${label} (optional)`} value={note} onChange={setNote} /> : null}
      {problem ? <ErrorText id={errorId}>{problem}</ErrorText> : null}
    </Box>
  )
}
