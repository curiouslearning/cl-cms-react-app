import Stack from '@mui/material/Stack'
import { useId } from 'react'

import { errorMessage } from '@/shared/api'
import { Button } from '@/shared/ui/button'
import { Label } from '@/shared/ui/label'
import { ErrorText, Muted } from '@/shared/ui/layout'
import { NativeSelect } from '@/shared/ui/native-select'

import { useCurrentLanguage } from './current-language-context'

/** The header's language picker (spec 007, US1): sets the language the Graphemes and Words sections work in. */
export function LanguageSelector() {
  const current = useCurrentLanguage()
  const id = useId()

  switch (current.status) {
    case 'loading':
      return <Muted>Loading languages…</Muted>
    case 'error':
      return (
        <Stack direction="row" sx={{ alignItems: 'center', gap: 1 }}>
          {/* Visible and announced, not only in a tooltip (T024). */}
          <ErrorText>Couldn't load the languages: {errorMessage(current.error)}</ErrorText>
          <Button variant="ghost" size="sm" aria-label="Retry loading the languages" onClick={current.retry}>
            Retry
          </Button>
        </Stack>
      )
    case 'ready':
      if (current.code === null) return <Muted>No languages yet</Muted>
      return (
        <Stack direction="row" sx={{ alignItems: 'center', gap: 1 }}>
          <Label htmlFor={id}>Language</Label>
          <NativeSelect id={id} compact value={current.code} onChange={(e) => current.choose(e.target.value)}>
            {current.languages.map((l) => (
              <option key={l.code} value={l.code}>
                {l.displayName} ({l.code})
              </option>
            ))}
          </NativeSelect>
        </Stack>
      )
    default: {
      const exhaustive: never = current
      return exhaustive
    }
  }
}
