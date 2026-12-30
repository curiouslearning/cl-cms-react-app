import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'
import type { FormEvent, ReactNode } from 'react'

import type { Language } from '@/shared/api'
import { Button } from '@/shared/ui/button'
import { ErrorText, Muted, Row } from '@/shared/ui/layout'

export interface AssetFormShellProps {
  readonly language: Language
  /** The language of the saved item, when it differs from the chosen one. */
  readonly itemLanguage?: string | undefined
  readonly editable: boolean
  readonly readOnlyNote: string
  readonly submitLabel: string
  readonly busy: boolean
  readonly error: string | null
  readonly onSubmit: (event: FormEvent) => void
  readonly onClose?: (() => void) | undefined
  /** The form's own fields. */
  readonly children: ReactNode
  /** More fields below them. */
  readonly extra?: ReactNode
}

/** The frame of the library's small forms: the language line, a read-only note, the fields, the error and the buttons. */
export function AssetFormShell({ language, itemLanguage, editable, readOnlyNote, submitLabel, busy, error, onSubmit, onClose, children, extra }: AssetFormShellProps) {
  return (
    <Stack sx={{ gap: 1.5 }}>
      <Muted>Language: {itemLanguage && itemLanguage !== language.code ? itemLanguage : `${language.displayName} (${language.code})`}</Muted>
      {editable ? null : <Muted>{readOnlyNote}</Muted>}
      <Stack component="form" noValidate onSubmit={onSubmit} sx={{ gap: 1.5 }}>
        <Box component="fieldset" disabled={!editable} sx={{ display: 'grid', gap: 1.5, border: 0, m: 0, p: 0, minWidth: 0 }}>
          {children}
          {extra}
        </Box>
        {error ? <ErrorText>{error}</ErrorText> : null}
        {editable ? (
          <Row>
            <Button type="submit" aria-disabled={busy || undefined}>
              {submitLabel}
            </Button>
            {onClose ? (
              <Button type="button" variant="outline" aria-disabled={busy || undefined} onClick={() => (busy ? undefined : onClose())}>
                Cancel
              </Button>
            ) : null}
            {busy ? <Muted>Saving…</Muted> : null}
          </Row>
        ) : onClose ? (
          <Row>
            <Button type="button" variant="outline" onClick={onClose}>
              Close
            </Button>
          </Row>
        ) : null}
      </Stack>
    </Stack>
  )
}
