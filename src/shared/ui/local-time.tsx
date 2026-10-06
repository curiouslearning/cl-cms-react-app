import Box from '@mui/material/Box'
import { useId } from 'react'

import { fmtFullTime, fmtShortTime } from '@/shared/lib/format'

/** Visually hidden, still read by assistive technology. */
const HIDDEN = {
  position: 'absolute',
  width: 1,
  height: 1,
  p: 0,
  m: -0.125,
  overflow: 'hidden',
  clip: 'rect(0 0 0 0)',
  whiteSpace: 'nowrap',
  border: 0,
} as const

/**
 * A table time (spec 005, D-2, T008): compact and local, with the original value as the `<time>` element's
 * machine-readable `dateTime`. The full local date, time and zone is available to everyone: it is the element's
 * accessible description (screen readers), and a tooltip shows it on hover and on keyboard focus (the element is
 * focusable; a `title` would serve mouse users only).
 */
export function LocalTime({ value }: { readonly value: string | null | undefined }) {
  const id = useId()
  const full = fmtFullTime(value)
  if (!full) {
    return (
      <Box component="time" dateTime={value ?? undefined}>
        {fmtShortTime(value)}
      </Box>
    )
  }
  return (
    <Box
      component="time"
      dateTime={value ?? undefined}
      tabIndex={0}
      aria-describedby={id}
      data-full={full}
      sx={{
        position: 'relative',
        textDecoration: 'underline dotted',
        textUnderlineOffset: 3,
        '&:hover::after, &:focus-visible::after': {
          content: 'attr(data-full)',
          position: 'absolute',
          left: 0,
          top: 'calc(100% + 4px)',
          zIndex: 'tooltip',
          whiteSpace: 'nowrap',
          px: 1,
          py: 0.5,
          borderRadius: 1,
          typography: 'caption',
          bgcolor: 'text.primary',
          color: 'background.paper',
        },
      }}
    >
      {fmtShortTime(value)}
      <Box component="span" id={id} sx={HIDDEN}>
        {full}
      </Box>
    </Box>
  )
}
