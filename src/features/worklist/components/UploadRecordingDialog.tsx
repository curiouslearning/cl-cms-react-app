import Stack from '@mui/material/Stack'
import { useState, type FormEvent } from 'react'

import { errorMessage, useApi, type CmsApi, type Language, type WorklistItem } from '@/shared/api'
import { AudioFileField } from '@/shared/ui/audio-file-field'
import { Button } from '@/shared/ui/button'
import { useConfirm } from '@/shared/ui/confirm-context'
import { ContentText } from '@/shared/ui/content-text'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/shared/ui/dialog'
import { ErrorText, Muted } from '@/shared/ui/layout'
import { NoteField } from '@/shared/ui/note-field'
import { useToast } from '@/shared/ui/toast-context'

import { KINDS } from '../model/worklistParams'
import { RecordField } from './RecordField'
import { SoundName } from './SoundName'
import { useRecorder } from './useRecorder'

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
 * Uploads one recording from the worklist (Git Issue 41): a file, checked for type and 5 MB when it is chosen, or what is
 * recorded here, whichever came last, and an optional note. It stays open with the reason when the upload fails. Closing
 * it asks first when something was recorded here, or is being recorded, and not uploaded (Git Issue 200).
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
  const [file, setFile] = useState<File | null>(null)
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  /** What the form says at the file's field; `failure` is why the request failed. */
  const [problem, setProblem] = useState<string | null>(null)
  const [failure, setFailure] = useState<string | null>(null)
  const [attempted, setAttempted] = useState(false)
  const { item, sound } = recording

  // The file field starts again, empty, when a new recording takes the place of a chosen file, and when a recording is
  // sent: a file refused meanwhile is not what is sent, so its reason goes.
  const [round, setRound] = useState(0)
  const emptyField = () => setRound((n) => n + 1)
  const recorder = useRecorder(() => {
    emptyField()
    setFile(null)
    setProblem(null)
  })
  const chosen = recorder.take?.file ?? file
  const confirm = useConfirm()
  /** "Upload recording" was pressed before the recording was done; forgotten once it is. */
  const [early, setEarly] = useState(false)
  if (early && recorder.state === 'idle') setEarly(false)

  const pick = (picked: File | null) => {
    setProblem(null)
    setFile(picked)
    if (picked) recorder.discard()
  }

  /** A chosen file is still on the person's disk; a recording made here is only here. */
  const close = async () => {
    if (busy) return
    const unsent = recorder.take !== null || recorder.state === 'recording'
    if (unsent && !(await confirm({ title: 'Discard the recording?', description: 'It was not uploaded.', confirmLabel: 'Discard', destructive: true }))) return
    onClose(attempted)
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (busy) return
    if (recorder.state !== 'idle') {
      setEarly(true)
      return
    }
    if (!chosen) {
      setProblem(recorder.unavailable ? 'Choose an audio file.' : 'Choose an audio file or record one.')
      return
    }
    if (recorder.take) emptyField()
    setProblem(null)
    setFailure(null)
    setBusy(true)
    try {
      await upload(api, recording, chosen, note.trim() || undefined)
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
        if (!open) void close()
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
          {/* What is being sent stays what the form shows; the note is read-only, which keeps its focus. */}
          <AudioFileField key={round} label="Audio file" problem={problem} disabled={busy || recorder.state === 'recording'} onChange={pick} />
          <RecordField recorder={recorder} disabled={busy} />
          <div>
            <NoteField label="Note about the recording (optional)" value={note} readOnly={busy} onChange={setNote} />
            {/* Always there and only its text changes, so a screen reader announces it; empty, it takes no height. */}
            <Muted>
              <span role="status">{busy ? 'Uploading…' : null}</span>
            </Muted>
          </div>
          {early ? <ErrorText>{recorder.state === 'asking' ? 'Answer the browser about the microphone first, or choose a file.' : 'Stop the recording first.'}</ErrorText> : null}
          {failure ? <ErrorText>{failure}</ErrorText> : null}
          <DialogFooter>
            <Button type="button" variant="outline" aria-disabled={busy || undefined} onClick={() => void close()}>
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
