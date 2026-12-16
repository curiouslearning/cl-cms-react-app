import Stack from '@mui/material/Stack'
import { useColorScheme } from '@mui/material/styles'
import { useEffect, useId } from 'react'

import { Label } from '@/shared/ui/label'
import { NativeSelect } from '@/shared/ui/native-select'

const CHOICES = [
  { value: 'system', label: 'Match the system' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
] as const

type Choice = (typeof CHOICES)[number]['value']

function isChoice(value: unknown): value is Choice {
  return CHOICES.some((choice) => choice.value === value)
}

/**
 * The top bar's light/dark switch (spec 112, US4). MUI keeps the choice in local storage and sets the scheme attribute on
 * `<html>`; "Match the system" (the default) follows the operating system. A value someone else left in storage that
 * is not one of the three choices reads, and is put back, as "Match the system".
 */
export function ColorSchemeSelect() {
  const { mode, setMode } = useColorScheme()
  const id = useId()
  const known = isChoice(mode)

  useEffect(() => {
    if (mode !== undefined && !known) setMode('system')
  }, [mode, known, setMode])

  return (
    <Stack direction="row" sx={{ alignItems: 'center', gap: 1 }}>
      <Label htmlFor={id}>Appearance</Label>
      <NativeSelect
        id={id}
        compact
        value={known ? mode : 'system'}
        onChange={(e) => {
          if (isChoice(e.target.value)) setMode(e.target.value)
        }}
      >
        {CHOICES.map((choice) => (
          <option key={choice.value} value={choice.value}>
            {choice.label}
          </option>
        ))}
      </NativeSelect>
    </Stack>
  )
}
