import { useId, useState, type ChangeEvent } from 'react'

import { acceptFor, checkFile } from '@/shared/lib/media'

import { Input } from './input'
import { Label } from './label'
import { ErrorText, Field, Muted } from './layout'

export interface AudioFileFieldProps {
  readonly label: string
  /** The file the form holds: its name is shown in place of the hint. */
  readonly file?: File | null
  /** What the form has to say about it, for example that a file is needed; shown in place of a refused file's reason. */
  readonly problem?: string | null
  readonly disabled?: boolean
  /** The chosen file, or `null` when it was refused or taken back. */
  readonly onChange: (file: File | null) => void
}

/** An audio file, checked like every audio upload (type, 5 MB) as soon as it is chosen. */
export function AudioFileField({ label, file = null, problem = null, disabled = false, onChange }: AudioFileFieldProps) {
  const id = useId()
  const [refusal, setRefusal] = useState<string | null>(null)
  const wrong = problem ?? refusal

  const pick = (event: ChangeEvent<HTMLInputElement>) => {
    const picked = event.target.files?.[0] ?? null
    const refused = picked ? checkFile(picked, 'audio') : null
    setRefusal(refused)
    onChange(refused ? null : picked)
    // A refused file is dropped, so the same one can be picked again later.
    if (refused) event.target.value = ''
  }

  return (
    <Field>
      <Label htmlFor={`${id}-file`}>{label}</Label>
      <Input
        id={`${id}-file`}
        type="file"
        accept={acceptFor('audio')}
        disabled={disabled}
        aria-describedby={wrong ? `${id}-problem` : `${id}-hint`}
        aria-invalid={wrong ? true : undefined}
        onChange={pick}
      />
      {wrong ? <ErrorText id={`${id}-problem`}>{wrong}</ErrorText> : <Muted id={`${id}-hint`}>{file ? file.name : 'MP3, WAV, OGG or WebM, up to 5 MB.'}</Muted>}
    </Field>
  )
}
