import { useId, type ChangeEvent } from 'react'

import { fileText } from '@/shared/lib/fileText'
import { Input } from '@/shared/ui/input'
import { Label } from '@/shared/ui/label'
import { ErrorText, Field, Muted } from '@/shared/ui/layout'

import { readSchema, type SchemaReading } from '../model/appRules'

export interface SchemaFileFieldProps {
  /** The last file read (`null` before any). */
  readonly reading: SchemaReading | null
  readonly onRead: (reading: SchemaReading | null) => void
  /** A problem to show while no file has been read, e.g. after a save attempt. */
  readonly missing?: string | null
  readonly disabled?: boolean
}

/**
 * A schema file picked from disk and read in the browser (spec 008, US2, research R5): shows the version it declares
 * before anything is saved, or why it can't be used. Contract v2's upload fallback.
 */
export function SchemaFileField({ reading, onRead, missing = null, disabled = false }: SchemaFileFieldProps) {
  const id = useId()
  const pick = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) {
      onRead(null)
      return
    }
    onRead(readSchema(await fileText(file)))
  }
  const problem = reading ? (reading.ok ? null : reading.problem) : missing
  return (
    <Field>
      <Label htmlFor={`${id}-file`}>Schema file (JSON)</Label>
      <Input
        id={`${id}-file`}
        type="file"
        accept=".json,application/json"
        disabled={disabled}
        aria-invalid={problem ? true : undefined}
        aria-describedby={`${id}-status`}
        onChange={(e) => void pick(e)}
      />
      {problem ? (
        <ErrorText id={`${id}-status`}>{problem}</ErrorText>
      ) : (
        <Muted id={`${id}-status`}>{reading?.ok ? `Schema version: ${reading.version}` : 'No file chosen yet.'}</Muted>
      )}
    </Field>
  )
}
