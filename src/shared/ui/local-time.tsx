import Box from '@mui/material/Box'
import Tooltip from '@mui/material/Tooltip'
import { useId } from 'react'

import { fmtFullTime, fmtShortTime } from '@/shared/lib/format'

/**
 * A table time (spec 005, D-2, T008, T011): compact and local, with the original value as the `<time>` element's
 * machine-readable `dateTime`.
 *
 * - Its accessible name is the visible time, set with `aria-label`: a focusable `<time>` takes no name from its
 *   content in Edge (QA, T015). The full local date, time and zone is its description, once (a `hidden` element, so
 *   it isn't read again in the reading order).
 * - A tooltip shows the full time on hover and on keyboard focus (the element is focusable). It renders in a portal,
 *   so the table's scrolling container can't clip it. `describeChild` keeps MUI from turning the tooltip text into
 *   the name, and our own `aria-describedby` and empty `title` take precedence over the tooltip's.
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
    <>
      <Tooltip title={full} describeChild placement="top" arrow>
        <Box
          component="time"
          dateTime={value ?? undefined}
          tabIndex={0}
          aria-label={fmtShortTime(value)}
          aria-describedby={id}
          title={undefined}
          sx={{ textDecoration: 'underline dotted', textUnderlineOffset: 3 }}
        >
          {fmtShortTime(value)}
        </Box>
      </Tooltip>
      <span id={id} hidden>
        {full}
      </span>
    </>
  )
}
