import CloseIcon from '@mui/icons-material/Close'
import IconButton from '@mui/material/IconButton'
import MuiDialog from '@mui/material/Dialog'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { createContext, useContext, useId, type ReactNode } from 'react'

/**
 * Modal dialogs on MUI `Dialog` (spec 004, research §R6): focus moves into the dialog, is trapped there, and returns
 * to the element that had it when the dialog opened (WCAG 2.4.3). Escape and the Close button close it.
 */

interface DialogState {
  readonly open: boolean
  readonly onOpenChange: (open: boolean) => void
  readonly titleId: string
  readonly descriptionId: string
}

const DialogContext = createContext<DialogState | null>(null)

function useDialog(): DialogState {
  const value = useContext(DialogContext)
  if (!value) throw new Error('Dialog parts must be used inside <Dialog>')
  return value
}

function Dialog({ open, onOpenChange, children }: Pick<DialogState, 'open' | 'onOpenChange'> & { readonly children?: ReactNode }) {
  const id = useId()
  return (
    <DialogContext.Provider value={{ open, onOpenChange, titleId: `${id}-title`, descriptionId: `${id}-description` }}>
      {children}
    </DialogContext.Provider>
  )
}

/** Hides an element visually while keeping it in the accessibility tree. */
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

interface DialogContentProps {
  readonly children?: ReactNode
  /** Show the Close (×) button in the corner. */
  readonly showCloseButton?: boolean
  /** Whether a click on the backdrop closes the dialog. */
  readonly dismissOnBackdrop?: boolean
  /** A large dialog that fills most of the screen (the game preview). */
  readonly wide?: boolean
}

function DialogContent({ children, showCloseButton = true, dismissOnBackdrop = true, wide = false }: DialogContentProps) {
  const { open, onOpenChange, titleId, descriptionId } = useDialog()
  return (
    <MuiDialog
      open={open}
      onClose={(_event, reason) => {
        if (reason === 'backdropClick' && !dismissOnBackdrop) return
        onOpenChange(false)
      }}
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      maxWidth={wide ? false : 'sm'}
      fullWidth
      slotProps={{
        paper: {
          sx: wide
            ? { width: 'min(1240px, 97vw)', height: 'min(840px, 94vh)', maxWidth: 'none', m: 1, overflow: 'hidden' }
            : { p: 3, gap: 2, position: 'relative' },
        },
      }}
    >
      {children}
      {showCloseButton ? (
        <IconButton aria-label="Close" onClick={() => onOpenChange(false)} size="small" sx={{ position: 'absolute', top: 12, right: 12 }}>
          <CloseIcon fontSize="small" />
        </IconButton>
      ) : null}
    </MuiDialog>
  )
}

function DialogHeader({ children }: { readonly children?: ReactNode }) {
  return <Stack sx={{ gap: 1, pr: 4 }}>{children}</Stack>
}

function DialogFooter({ children }: { readonly children?: ReactNode }) {
  return <Stack direction={{ xs: 'column-reverse', sm: 'row' }} sx={{ gap: 1, justifyContent: 'flex-end' }}>{children}</Stack>
}

interface DialogTitleProps {
  readonly children?: ReactNode
  /** A smaller, single-line title that truncates (the game preview's toolbar). */
  readonly compact?: boolean
}

function DialogTitle({ children, compact = false }: DialogTitleProps) {
  const { titleId } = useDialog()
  return (
    <Typography
      component="h2"
      variant={compact ? 'subtitle2' : 'h6'}
      noWrap={compact}
      id={titleId}
      sx={{ fontWeight: 600, lineHeight: 1.4, minWidth: 0 }}
    >
      {children}
    </Typography>
  )
}

interface DialogDescriptionProps {
  readonly children?: ReactNode
  /** Keep the description for assistive technology only. */
  readonly visuallyHidden?: boolean
}

function DialogDescription({ children, visuallyHidden = false }: DialogDescriptionProps) {
  const { descriptionId } = useDialog()
  return (
    <Typography
      variant="body2"
      color="text.secondary"
      id={descriptionId}
      sx={{ whiteSpace: 'pre-line', ...(visuallyHidden ? HIDDEN : {}) }}
    >
      {children}
    </Typography>
  )
}

export { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle }
