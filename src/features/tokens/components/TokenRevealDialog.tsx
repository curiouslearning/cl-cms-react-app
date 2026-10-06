import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import { useEffect, useRef, useState } from 'react'

import type { CreatedToken } from '@/shared/api'
import { Button } from '@/shared/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/shared/ui/dialog'
import { useToast } from '@/shared/ui/toast-context'

type CopyState = 'idle' | 'copied' | 'failed'

/** How long the Copy button reads "Copied!". */
export const COPIED_MS = 2000

async function copyText(text: string, fallbackSelect: () => void): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text)
      return true
    }
  } catch {
    // Fall through to the legacy path (non-secure contexts such as plain http on a LAN).
  }
  try {
    fallbackSelect()
    return typeof document.execCommand === 'function' && document.execCommand('copy')
  } catch {
    return false
  }
}

/** Shows a new token's value exactly once (US7 scenarios 2–3). `created: null` closes it. */
export function TokenRevealDialog({ created, onClose }: { readonly created: CreatedToken | null; readonly onClose: () => void }) {
  const toast = useToast()
  const [copy, setCopy] = useState<CopyState>('idle')
  const valueRef = useRef<HTMLElement>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  useEffect(() => () => clearTimeout(timer.current), [])

  const selectValue = () => {
    const el = valueRef.current
    const selection = window.getSelection()
    if (!el || !selection) return
    const range = document.createRange()
    range.selectNodeContents(el)
    selection.removeAllRanges()
    selection.addRange(range)
  }

  const onCopy = async () => {
    if (!created) return
    clearTimeout(timer.current)
    if (await copyText(created.token, selectValue)) {
      setCopy('copied')
      toast.show('Token copied to clipboard')
      timer.current = setTimeout(() => setCopy((c) => (c === 'copied' ? 'idle' : c)), COPIED_MS)
    } else {
      selectValue()
      setCopy('failed')
      toast.show('Copy failed — select and copy manually', 'error')
    }
  }

  const close = () => {
    setCopy('idle')
    onClose()
  }

  return (
    <Dialog open={created !== null} onOpenChange={(open) => !open && close()}>
      {created ? (
        <DialogContent showCloseButton={false} dismissOnBackdrop={false}>
          <DialogHeader>
            <DialogTitle>New MCP token — {created.record.name}</DialogTitle>
            <DialogDescription>
              <strong>Copy it now.</strong> For security, this token is shown only once — after you close this dialog it can
              never be viewed again (only its last 4 characters are kept).
            </DialogDescription>
          </DialogHeader>
          <Box
            component="code"
            ref={valueRef}
            aria-label="Token value"
            sx={{ display: 'block', bgcolor: 'action.hover', borderRadius: 2, px: 1.5, py: 1, typography: 'body2', fontFamily: 'monospace', wordBreak: 'break-all' }}
          >
            {created.token}
          </Box>
          <Typography role="status" aria-live="polite" variant="body2" color={copy === 'failed' ? 'error' : 'success.main'} sx={{ minHeight: 20 }}>
            {copy === 'copied' ? 'Token copied to clipboard' : copy === 'failed' ? 'Copy failed — the token is selected, press Ctrl+C / ⌘C to copy it' : ''}
          </Typography>
          <DialogFooter>
            <Button variant="outline" onClick={close}>
              I've saved it — close
            </Button>
            <Button variant={copy === 'copied' ? 'success' : 'default'} onClick={() => void onCopy()}>
              {copy === 'copied' ? '✓ Copied!' : 'Copy token'}
            </Button>
          </DialogFooter>
        </DialogContent>
      ) : null}
    </Dialog>
  )
}
