import Box from '@mui/material/Box'
import Checkbox from '@mui/material/Checkbox'
import FormControlLabel from '@mui/material/FormControlLabel'
import FormLabel from '@mui/material/FormLabel'

import { errorMessage, useApi } from '@/shared/api'
import { useAsync } from '@/shared/hooks/useAsync'
import { LoadFailure } from '@/shared/ui/load-failure'
import { LoadState } from '@/shared/ui/page'

/** The languages a reviewer covers (Git Issue 61): one checkbox for each language of the CMS. */
export function LanguageChoice({ value, onChange }: { readonly value: readonly string[]; readonly onChange: (codes: readonly string[]) => void }) {
  const api = useApi()
  const languages = useAsync(() => api.languages.list(), [api])
  return (
    <Box component="fieldset" sx={{ border: 1, borderColor: 'divider', borderRadius: 1, m: 0, px: 1.5, py: 1, minWidth: 0 }}>
      <FormLabel component="legend" sx={{ typography: 'caption', px: 0.5 }}>
        Languages they review
      </FormLabel>
      {languages.status === 'loading' ? (
        <LoadState />
      ) : languages.status === 'error' ? (
        <LoadFailure message={`Couldn't load the languages: ${errorMessage(languages.error)}`} onRetry={languages.reload} retryLabel="Try again: load the languages" />
      ) : (
        <Box sx={{ display: 'flex', flexWrap: 'wrap', columnGap: 2, maxHeight: 220, overflowY: 'auto' }}>
          {languages.data.map((l) => (
            <FormControlLabel
              key={l.code}
              control={
                <Checkbox
                  size="small"
                  checked={value.includes(l.code)}
                  onChange={(e) => onChange(e.target.checked ? [...value, l.code] : value.filter((code) => code !== l.code))}
                />
              }
              label={`${l.displayName} (${l.code})`}
            />
          ))}
        </Box>
      )}
    </Box>
  )
}
