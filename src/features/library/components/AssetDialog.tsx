import type { ReactNode } from 'react'

import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/shared/ui/dialog'

export interface AssetDialogProps {
  readonly title: string
  /** For assistive technology; the dialog's visible content is the form. */
  readonly description: string
  readonly onClose: () => void
  /** A request is running: Escape, the backdrop and the close button leave the dialog open. */
  readonly busy?: boolean
  readonly children: ReactNode
}

/**
 * The shell of the library's create and edit dialogs (spec 016, FR-021, FR-023): a titled modal that traps focus and
 * returns it to the button that opened it, and does not close under a running request.
 */
export function AssetDialog({ title, description, onClose, busy = false, children }: AssetDialogProps) {
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !busy) onClose()
      }}
    >
      <DialogContent dismissOnBackdrop={false} showCloseButton={!busy}>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription visuallyHidden>{description}</DialogDescription>
        </DialogHeader>
        {children}
      </DialogContent>
    </Dialog>
  )
}
