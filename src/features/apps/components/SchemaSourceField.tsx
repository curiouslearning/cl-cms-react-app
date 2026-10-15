import FormControl from '@mui/material/FormControl'
import FormControlLabel from '@mui/material/FormControlLabel'
import FormLabel from '@mui/material/FormLabel'
import Radio from '@mui/material/Radio'
import RadioGroup from '@mui/material/RadioGroup'
import Stack from '@mui/material/Stack'
import { useId } from 'react'

import { schemaUrlFor } from '@/shared/api/schemaUrl'
import { Muted } from '@/shared/ui/layout'

import type { SchemaReading, SchemaSource } from '../model/appRules'
import { SchemaFileField } from './SchemaFileField'

export interface SchemaSourceFieldProps {
  readonly source: SchemaSource
  readonly onSourceChange: (source: SchemaSource) => void
  /** The URL typed in the form, to say where the schema will be loaded from. */
  readonly url: string
  /** The saved schema version on edit; `null` on create (then "Keep the current schema" isn't offered). */
  readonly currentVersion: string | null
  readonly reading: SchemaReading | null
  readonly onRead: (reading: SchemaReading | null) => void
  /** Shown under the file field while no file was read, after a save attempt. */
  readonly missingFile: string | null
  readonly disabled?: boolean
}

const SOURCES: readonly SchemaSource[] = ['app', 'file', 'keep']
const isSource = (value: string): value is SchemaSource => SOURCES.some((s) => s === value)

/**
 * Where the app's schema comes from on save (contract v2, research R17): loaded from the app (the default; the form
 * shows the address), a schema file (the fallback), or, on edit, the current schema kept.
 */
export function SchemaSourceField({
  source,
  onSourceChange,
  url,
  currentVersion,
  reading,
  onRead,
  missingFile,
  disabled = false,
}: SchemaSourceFieldProps) {
  const id = useId()
  const schemaUrl = schemaUrlFor(url.trim())
  return (
    <FormControl component="fieldset" disabled={disabled}>
      <FormLabel component="legend" sx={{ fontSize: '0.75rem', fontWeight: 500, mb: 0.5 }}>
        Schema
      </FormLabel>
      <RadioGroup
        name={`${id}-source`}
        value={source}
        onChange={(e) => {
          if (isSource(e.target.value)) onSourceChange(e.target.value)
        }}
      >
        <FormControlLabel value="app" control={<Radio size="small" />} label="Load from the app" />
        <FormControlLabel value="file" control={<Radio size="small" />} label="Upload a schema file" />
        {currentVersion === null ? null : (
          <FormControlLabel value="keep" control={<Radio size="small" />} label="Keep the current schema" />
        )}
      </RadioGroup>
      <Stack sx={{ gap: 1, mt: 0.5 }}>
        {source === 'app' ? (
          <Muted>
            {schemaUrl
              ? `The schema will be loaded from ${schemaUrl} when you save.`
              : "Enter the app's URL to see where the schema will be loaded from."}
          </Muted>
        ) : null}
        {source === 'file' ? (
          <SchemaFileField reading={reading} onRead={onRead} missing={missingFile} disabled={disabled} />
        ) : null}
        {source === 'keep' && currentVersion !== null ? <Muted>The app keeps schema {currentVersion}.</Muted> : null}
      </Stack>
    </FormControl>
  )
}
