import Dialog from '@mui/material/Dialog'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useId } from 'react'

import { Button } from './button'
import type { ConfirmOptions } from './confirm-context'

interface ConfirmDialogProps {
  readonly options: ConfirmOptions
  readonly onAnswer: (confirmed: boolean) => void
}

/**
 * The confirmation itself, an MUI alert dialog (loaded on demand by `ConfirmProvider`). Cancel has focus first, so
 * Enter never confirms by accident; Escape cancels; a click outside does nothing; focus returns to the control that
 * asked when it closes (MUI restores it). It is described by its description only when it has one: without one the
 * title is all it says, read once (Git Issue 150).
 */
export default function ConfirmDialog({ options, onAnswer }: ConfirmDialogProps) {
  const id = useId()
  return (
    <Dialog
      open
      role="alertdialog"
      onClose={(_event, reason) => {
        if (reason !== 'backdropClick') onAnswer(false)
      }}
      aria-labelledby={`${id}-title`}
      aria-describedby={options.description ? `${id}-description` : undefined}
      maxWidth="sm"
      fullWidth
      slotProps={{ paper: { sx: { p: 3, gap: 2 } } }}
    >
      <Stack sx={{ gap: 1 }}>
        <Typography component="h2" variant="h6" id={`${id}-title`} sx={{ fontWeight: 600, lineHeight: 1.4 }}>
          {options.title}
        </Typography>
        {options.description ? (
          <Typography variant="body2" color="textSecondary" id={`${id}-description`} sx={{ whiteSpace: 'pre-line' }}>
            {options.description}
          </Typography>
        ) : null}
      </Stack>
      <Stack direction={{ xs: 'column-reverse', sm: 'row' }} sx={{ gap: 1, justifyContent: 'flex-end' }}>
        <Button variant="outline" autoFocus onClick={() => onAnswer(false)}>
          {options.cancelLabel ?? 'Cancel'}
        </Button>
        <Button variant={options.destructive ? 'destructive' : 'default'} onClick={() => onAnswer(true)}>
          {options.confirmLabel ?? 'Confirm'}
        </Button>
      </Stack>
    </Dialog>
  )
}
