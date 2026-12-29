import Stack from '@mui/material/Stack'
import { useId, useState, type ChangeEvent, type FormEvent } from 'react'

import { errorMessage, useApi, type CmsApi, type Language, type WorklistItem } from '@/shared/api'
import { acceptFor, checkFile } from '@/shared/lib/media'
import { Button } from '@/shared/ui/button'
import { ContentText } from '@/shared/ui/content-text'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/shared/ui/dialog'
import { Input } from '@/shared/ui/input'
import { Label } from '@/shared/ui/label'
import { ErrorText, Field, Muted } from '@/shared/ui/layout'
import { NoteField } from '@/shared/ui/note-field'
import { useToast } from '@/shared/ui/toast-context'

import { KINDS } from '../model/worklistParams'
import { SoundName } from './SoundName'

/** One missing recording: an item's own, or that of one of a letter's sounds. */
export interface MissingRecording {
  readonly item: WorklistItem
  readonly sound: NonNullable<WorklistItem['sounds']>[number] | null
}

/** The upload the library's panel makes for the same item (Git Issue 39: with its note). */
function upload(api: CmsApi, { item, sound }: MissingRecording, file: File, note: string | undefined): Promise<unknown> {
  switch (item.type) {
    case 'grapheme':
      return sound === null ? Promise.reject(new Error('A letter keeps its audio on its sounds.')) : api.graphemes.uploadSoundAudio(item.id, sound.id, file, note)
    case 'syllable':
      return api.syllables.uploadAudio(item.id, file, note)
    case 'word':
      return api.words.uploadAudio(item.id, file, note)
    case 'sentence':
      return api.sentences.uploadAudio(item.id, file, note)
    default: {
      const exhaustive: never = item.type
      return exhaustive
    }
  }
}

/**
 * Uploads one recording from the worklist (Git Issue 41): the file, checked for type and 5 MB when it is chosen, and an
 * optional note. It stays open with the reason when the upload fails.
 */
export function UploadRecordingDialog({
  recording,
  language,
  onClose,
  onSaved,
}: {
  readonly recording: MissingRecording
  readonly language: Language
  /** `attempted`: an upload failed first, so the item may be gone, or recorded without an answer. */
  readonly onClose: (attempted: boolean) => void
  readonly onSaved: () => void
}) {
  const api = useApi()
  const toast = useToast()
  const id = useId()
  const [file, setFile] = useState<File | null>(null)
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  /** What is wrong with the file, said at its field; `failure` is why the request failed. */
  const [problem, setProblem] = useState<string | null>(null)
  const [failure, setFailure] = useState<string | null>(null)
  const [attempted, setAttempted] = useState(false)
  const { item, sound } = recording

  const pick = (event: ChangeEvent<HTMLInputElement>) => {
    const picked = event.target.files?.[0] ?? null
    const refused = picked ? checkFile(picked, 'audio') : null
    setProblem(refused)
    setFile(refused ? null : picked)
    // A refused file is dropped, so the same one can be picked again later.
    if (refused) event.target.value = ''
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (busy) return
    if (!file) {
      setProblem('Choose an audio file.')
      return
    }
    setProblem(null)
    setFailure(null)
    setBusy(true)
    try {
      await upload(api, recording, file, note.trim() || undefined)
      toast.show('Audio saved')
      onSaved()
    } catch (error) {
      setFailure(errorMessage(error))
      setAttempted(true)
      setBusy(false)
    }
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !busy) onClose(attempted)
      }}
    >
      <DialogContent dismissOnBackdrop={false} showCloseButton={!busy}>
        <DialogHeader>
          <DialogTitle>Upload a recording</DialogTitle>
          <DialogDescription>
            {KINDS[item.type].one}{' '}
            <ContentText lang={language.code}>{item.text}</ContentText>
            {sound ? (
              <>
                {', sound '}
                <SoundName sound={sound} lang={language.code} />
              </>
            ) : null}
            {`, in ${language.displayName}`}
          </DialogDescription>
        </DialogHeader>
        <Stack component="form" noValidate onSubmit={(event: FormEvent) => void submit(event)} sx={{ gap: 2 }}>
          <Field>
            <Label htmlFor={`${id}-file`}>Audio file</Label>
            {/* What is being sent stays what the form shows; the note keeps its focus, so it only ignores typing. */}
            <Input
              id={`${id}-file`}
              type="file"
              accept={acceptFor('audio')}
              disabled={busy}
              aria-describedby={problem ? `${id}-problem` : `${id}-hint`}
              aria-invalid={problem ? true : undefined}
              onChange={pick}
            />
            {problem ? <ErrorText id={`${id}-problem`}>{problem}</ErrorText> : <Muted id={`${id}-hint`}>MP3, WAV, OGG or WebM, up to 5 MB.</Muted>}
          </Field>
          <div>
            <NoteField label="Note about the recording (optional)" value={note} onChange={(next) => (busy ? undefined : setNote(next))} />
            {/* Always there and only its text changes, so a screen reader announces it; empty, it takes no height. */}
            <Muted>
              <span role="status">{busy ? 'Uploading…' : null}</span>
            </Muted>
          </div>
          {failure ? <ErrorText>{failure}</ErrorText> : null}
          <DialogFooter>
            <Button type="button" variant="outline" aria-disabled={busy || undefined} onClick={() => (busy ? undefined : onClose(attempted))}>
              Cancel
            </Button>
            <Button type="submit" aria-disabled={busy || undefined}>
              Upload recording
            </Button>
          </DialogFooter>
        </Stack>
      </DialogContent>
    </Dialog>
  )
}
