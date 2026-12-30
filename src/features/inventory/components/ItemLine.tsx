import EditIcon from '@mui/icons-material/Edit'
import Box from '@mui/material/Box'
import Link from '@mui/material/Link'
import Stack from '@mui/material/Stack'
import Tooltip from '@mui/material/Tooltip'
import Typography from '@mui/material/Typography'
import { useId, type ReactNode } from 'react'

import type { InventoryItem } from '@/shared/api'
import { fmtBytes } from '@/shared/lib/format'
import { Badge } from '@/shared/ui/badge'
import { Button } from '@/shared/ui/button'
import { RouterLink } from '@/shared/ui/link'

import { gameTitle } from '../model/buildTree'
import { pinnedByBadge } from '../model/pinnedBy'

export interface ItemLineProps {
  readonly item: InventoryItem
  readonly label: string
  /** Leading slot (the language-pack preview thumbnail). */
  readonly thumbnail?: ReactNode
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
 * Git Issue 148: the "Pinned by" badge. When its text leaves names out, every name is reachable as `LocalTime` makes
 * its full time: the badge is focusable, a tooltip shows them on hover and on keyboard focus, and the full sentence is
 * its description, once (a `hidden` element, so it isn't read again in the reading order).
 */
function PinnedBy({ badge }: { readonly badge: { readonly text: string; readonly title: string; readonly allNamed: boolean } }) {
  const id = useId()
  if (badge.allNamed) return <Badge title={badge.title}>{badge.text}</Badge>
  return (
    <>
      <Tooltip title={badge.title} describeChild placement="top" arrow>
        <Box component="span" tabIndex={0} aria-describedby={id} title={undefined} sx={{ display: 'inline-flex' }}>
          <Badge>{badge.text}</Badge>
        </Box>
      </Tooltip>
      <span id={id} hidden>
        {badge.title}
      </span>
    </>
  )
}

/**
 * One content item in the inventory tree: label, version, size, the manifests that pin it (Git Issue 148), and version
 * notes. Manifest v2 (spec 023) has no channel; spec 044 removed it from the client.
 */
export function ItemLine({ item, label, thumbnail, onEditNotes, onDelete }: ItemLineProps) {
  // Names the version and its game: several games have an "Engine runtime v1" (Git Issue 150).
  const notesLabel = `${label} v${item.version} of ${gameTitle(item)}`
  const pinned = pinnedByBadge(item.pinnedBy)
  return (
    <Box component="li" sx={{ listStyle: 'none', borderTop: 1, borderColor: 'divider', py: 0.75, pl: 2, '&:first-of-type': { borderTop: 0 } }}>
      <Stack direction="row" sx={{ alignItems: 'center', gap: 1.5, typography: 'body2' }}>
        {thumbnail}
        <Box component="span" sx={{ minWidth: 128, fontWeight: 500 }}>
          {label}
        </Box>{' '}
        <Stack component="span" direction="row" sx={{ alignItems: 'center', gap: 1, color: 'text.secondary' }}>
          {/* Git Issue 58: the version's page, where it came from. Its name starts with the text on screen. */}
          <RouterLink to={`/inventory/versions/${encodeURIComponent(item.id)}`} aria-label={`v${String(item.version)}, ${label} of ${gameTitle(item)}: where it came from`}>
            v{item.version}
          </RouterLink> <span>{fmtBytes(item.size)}</span>{' '}
          {pinned ? <PinnedBy badge={pinned} /> : null}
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
