import Stack from '@mui/material/Stack'

import { Button } from './button'
import { ErrorText } from './layout'

/** Data that failed to load, with a way to try again (spec 007, T026). The message is announced as an alert. */
export function LoadFailure({
  message,
  onRetry,
  retryLabel = 'Try again',
}: {
  readonly message: string
  readonly onRetry: () => void
  /** The button's accessible name when "Try again" alone wouldn't say what is retried; it starts with "Try again". */
  readonly retryLabel?: string
}) {
  return (
    <Stack direction="row" sx={{ flexWrap: 'wrap', alignItems: 'center', gap: 1 }}>
      <ErrorText>{message}</ErrorText>
      <Button variant="outline" size="sm" aria-label={retryLabel === 'Try again' ? undefined : retryLabel} onClick={onRetry}>
        Try again
      </Button>
    </Stack>
  )
}
