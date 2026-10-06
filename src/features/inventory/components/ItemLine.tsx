import EditIcon from '@mui/icons-material/Edit'
import Box from '@mui/material/Box'
import Link from '@mui/material/Link'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import type { ReactNode } from 'react'

import type { InventoryItem } from '@/shared/api'
import { fmtBytes } from '@/shared/lib/format'
import { Badge } from '@/shared/ui/badge'

export interface ItemLineProps {
  readonly item: InventoryItem
  readonly label: string
  /** Leading slot (the language-pack preview thumbnail). */
  readonly thumbnail?: ReactNode
  /** The channel badge; defaults to a plain, read-only badge. */
  readonly channel?: ReactNode
  /** Opens the version-notes editor; absent for read-only viewers. */
  readonly onEditNotes?: (item: InventoryItem) => void
}

export function ChannelBadge({ status }: { readonly status: InventoryItem['status'] }) {
  return <Badge variant={status === 'production' ? 'success' : 'warning'}>{status}</Badge>
}

/** A text-style button (MUI `Link` rendered as `<button>`): dotted underline, theme focus outline. */
function NotesButton({ label, onClick, children }: { readonly label: string; readonly onClick: () => void; readonly children: ReactNode }) {
  return (
    <Link
      component="button"
      type="button"
      variant="caption"
      color="text.secondary"
      aria-label={label}
      onClick={onClick}
      sx={{ textDecorationStyle: 'dotted', display: 'inline-flex', alignItems: 'center', gap: 0.5 }}
    >
      {children}
    </Link>
  )
}

/** One content item in the inventory tree: label, version, channel, size and version notes. */
export function ItemLine({ item, label, thumbnail, channel, onEditNotes }: ItemLineProps) {
  const notesLabel = `${label} v${item.version}`
  return (
    <Box component="li" sx={{ listStyle: 'none', borderTop: 1, borderColor: 'divider', py: 0.75, pl: 2, '&:first-of-type': { borderTop: 0 } }}>
      <Stack direction="row" sx={{ alignItems: 'center', gap: 1.5, typography: 'body2' }}>
        {thumbnail}
        <Box component="span" sx={{ minWidth: 128, fontWeight: 500 }}>
          {label}
        </Box>{' '}
        <Stack component="span" direction="row" sx={{ alignItems: 'center', gap: 1, color: 'text.secondary' }}>
          <span>v{item.version}</span> {channel ?? <ChannelBadge status={item.status} />} <span>{fmtBytes(item.size)}</span>
        </Stack>
      </Stack>
      {item.versionNotes ? (
        <Typography
          variant="caption"
          color="text.secondary"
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
