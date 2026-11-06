import { useId, useState, type ChangeEvent } from 'react'

import { acceptFor, checkFile } from '@/shared/lib/media'
import { Input } from '@/shared/ui/input'
import { Label } from '@/shared/ui/label'
import { ErrorText, Field, Muted } from '@/shared/ui/layout'

/** An optional audio file for a new item, checked like every audio upload (type, 5 MB) as soon as it is chosen. */
export function AudioFileField({ file, onChange }: { readonly file: File | null; readonly onChange: (file: File | null) => void }) {
  const id = useId()
  const [problem, setProblem] = useState<string | null>(null)

  const pick = (event: ChangeEvent<HTMLInputElement>) => {
    const picked = event.target.files?.[0] ?? null
    const refused = picked ? checkFile(picked, 'audio') : null
    setProblem(refused)
    onChange(picked && !refused ? picked : null)
    // A refused file is dropped, so the same one can be picked again later.
    if (refused) event.target.value = ''
  }

  return (
    <Field>
      <Label htmlFor={`${id}-file`}>Audio file (optional)</Label>
      <Input
        id={`${id}-file`}
        type="file"
        accept={acceptFor('audio')}
        aria-describedby={problem ? `${id}-problem` : `${id}-hint`}
        aria-invalid={problem ? true : undefined}
        onChange={pick}
      />
      {problem ? <ErrorText id={`${id}-problem`}>{problem}</ErrorText> : <Muted id={`${id}-hint`}>{file ? file.name : 'MP3, WAV, OGG or WebM, up to 5 MB.'}</Muted>}
    </Field>
  )
}
