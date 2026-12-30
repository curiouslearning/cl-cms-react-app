import type { ReactNode } from 'react'

import { Dialog, DialogContent } from './dialog'

/** A dialog around a form, open while it is rendered. While it saves nothing closes it, so its answer is always seen. */
export function FormDialog({ saving, onClose, children }: { readonly saving: boolean; readonly onClose: () => void; readonly children: ReactNode }) {
  return (
    <Dialog open onOpenChange={(next) => !next && !saving && onClose()}>
      <DialogContent showCloseButton={!saving}>{children}</DialogContent>
    </Dialog>
  )
}
