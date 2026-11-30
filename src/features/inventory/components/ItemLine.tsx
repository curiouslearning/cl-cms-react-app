import EditIcon from '@mui/icons-material/Edit'
import Box from '@mui/material/Box'
import Link from '@mui/material/Link'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import type { ReactNode } from 'react'

import type { InventoryItem } from '@/shared/api'
import { fmtBytes } from '@/shared/lib/format'
import { Badge } from '@/shared/ui/badge'
import { Button } from '@/shared/ui/button'

export interface ItemLineProps {
  readonly item: InventoryItem
  readonly label: string
  /** Leading slot (the language-pack preview thumbnail). */
  readonly thumbnail?: ReactNode
  /** Spec 023 (D1): the newest version of its slot, which the next Publish uses. */
  readonly newest?: boolean
  /** Opens the version-notes editor; absent for read-only viewers. */
  readonly onEditNotes?: (item: InventoryItem) => void
  /** Spec 023 (US4): "Delete this version"; absent for read-only viewers. */
  readonly onDelete?: (item: InventoryItem, opener: HTMLElement) => void
}

/** A text-style button (MUI `Link` rendered as `<button>`): dotted underline, theme focus outline. */
function NotesButton({ label, onClick, children }: { readonly label: string; readonly onClick: () => void; readonly children: ReactNode }) {
  return (
    <Link
      component="button"
      type="button"
      variant="caption"
      color="textSecondary"
      aria-label={label}
      onClick={onClick}
      sx={{ textDecorationStyle: 'dotted', display: 'inline-flex', alignItems: 'center', gap: 0.5 }}
    >
      {children}
    </Link>
  )
}

/**
 * One content item in the inventory tree: label, version, size, whether the next Publish uses it, and version notes.
 * Manifest v2 (spec 023) has no development/production channel, so none is shown.
 */
export function ItemLine({ item, label, thumbnail, newest = false, onEditNotes, onDelete }: ItemLineProps) {
  const notesLabel = `${label} v${item.version}`
  return (
    <Box component="li" sx={{ listStyle: 'none', borderTop: 1, borderColor: 'divider', py: 0.75, pl: 2, '&:first-of-type': { borderTop: 0 } }}>
      <Stack direction="row" sx={{ alignItems: 'center', gap: 1.5, typography: 'body2' }}>
        {thumbnail}
        <Box component="span" sx={{ minWidth: 128, fontWeight: 500 }}>
          {label}
        </Box>{' '}
        <Stack component="span" direction="row" sx={{ alignItems: 'center', gap: 1, color: 'text.secondary' }}>
          <span>v{item.version}</span> <span>{fmtBytes(item.size)}</span>{' '}
          {newest ? (
            <Badge variant="success" title="The next Publish uses this version">
              goes live on next Publish
            </Badge>
          ) : null}
          {onDelete ? (
            <Button variant="ghost" size="sm" aria-label={`Delete this version, ${notesLabel}`} onClick={(e) => onDelete(item, e.currentTarget)}>
              Delete this version
            </Button>
          ) : null}
        </Stack>
      </Stack>
      {item.versionNotes ? (
        <Typography
          variant="caption"
          color="textSecondary"
          component="p"
          title="Version notes"
          sx={{ mt: 0.25, pl: 5.5, display: 'flex', alignItems: 'center', gap: 0.5 }}
        >
          <EditIcon aria-hidden="true" sx={{ fontSize: 12 }} />
          <span>{item.versionNotes}</span>
          {onEditNotes ? (
            <NotesButton label={`Edit version notes for ${notesLabel}`} onClick={() => onEditNotes(item)}>
              edit
            </NotesButton>
          ) : null}
        </Typography>
      ) : onEditNotes ? (
        <Typography variant="caption" component="p" sx={{ mt: 0.25, pl: 5.5 }}>
          <NotesButton label={`Add version notes for ${notesLabel}`} onClick={() => onEditNotes(item)}>
            <EditIcon aria-hidden="true" sx={{ fontSize: 12 }} /> add notes
          </NotesButton>
        </Typography>
      ) : null}
    </Box>
  )
}
