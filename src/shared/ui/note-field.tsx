import { useId } from 'react'

import { Input } from './input'
import { Label } from './label'
import { Field } from './layout'

/** The API's limit for a recording's note. */
const MAX_NOTE = 500

/** Git Issue 39: what to remember about the recording uploaded next (who reads it, what changed). `label` names it. */
export function NoteField({
  label,
  value,
  readOnly = false,
  onChange,
}: {
  readonly label: string
  readonly value: string
  /** While the recording it goes with is being sent. */
  readonly readOnly?: boolean
  readonly onChange: (value: string) => void
}) {
  const id = useId()
  return (
    <Field>
      <Label htmlFor={id}>{label}</Label>
      <Input id={id} value={value} maxLength={MAX_NOTE} readOnly={readOnly} onChange={(e) => onChange(e.target.value)} />
    </Field>
  )
}
