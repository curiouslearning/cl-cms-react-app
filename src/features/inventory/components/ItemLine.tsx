import { Pencil } from 'lucide-react'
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

/** One content item in the inventory tree: label, version, channel, size and version notes. */
export function ItemLine({ item, label, thumbnail, channel, onEditNotes }: ItemLineProps) {
  return (
    <li className="border-t py-1.5 pl-4 text-sm first:border-t-0">
      <div className="flex items-center gap-3">
        {thumbnail}
        <span className="min-w-32 font-medium">{label}</span>{' '}
        <span className="text-muted-foreground flex items-center gap-2">
          <span>v{item.version}</span> {channel ?? <ChannelBadge status={item.status} />}{' '}
          <span>{fmtBytes(item.size)}</span>
        </span>
      </div>
      {item.versionNotes ? (
        <p className="text-muted-foreground mt-0.5 flex items-center gap-1 pl-11 text-xs" title="Version notes">
          <Pencil aria-hidden="true" className="size-3" />
          <span>{item.versionNotes}</span>
          {onEditNotes ? (
            <button
              type="button"
              className="hover:text-foreground underline decoration-dotted"
              aria-label={`Edit version notes for ${label} v${item.version}`}
              onClick={() => onEditNotes(item)}
            >
              edit
            </button>
          ) : null}
        </p>
      ) : onEditNotes ? (
        <p className="mt-0.5 pl-11 text-xs">
          <button
            type="button"
            className="text-muted-foreground hover:text-foreground flex items-center gap-1 underline decoration-dotted"
            aria-label={`Add version notes for ${label} v${item.version}`}
            onClick={() => onEditNotes(item)}
          >
            <Pencil aria-hidden="true" className="size-3" /> add notes
          </button>
        </p>
      ) : null}
    </li>
  )
}
