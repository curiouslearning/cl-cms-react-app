import Box from '@mui/material/Box'

import { fmtFullTime, fmtShortTime } from '@/shared/lib/format'

/**
 * A table time (spec 005, D-2): compact and local, with the full local date, time and zone as its tooltip, and the
 * original value as the `<time>` element's machine-readable `dateTime`.
 */
export function LocalTime({ value }: { readonly value: string | null | undefined }) {
  const full = fmtFullTime(value)
  return (
    <Box component="time" dateTime={value ?? undefined} title={full || undefined}>
      {fmtShortTime(value)}
    </Box>
  )
}
