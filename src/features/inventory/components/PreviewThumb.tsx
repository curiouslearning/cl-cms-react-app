import { Play } from 'lucide-react'
import { useState } from 'react'

import type { InventoryItem } from '@/shared/api'

interface PreviewThumbProps {
  readonly item: InventoryItem
  readonly label: string
  readonly iconUrl: string
  readonly onPreview: (item: InventoryItem) => void
}

/** A language pack's icon (or a play glyph) that opens its preview. */
export function PreviewThumb({ item, label, iconUrl, onPreview }: PreviewThumbProps) {
  const [broken, setBroken] = useState(false)
  return (
    <button
      type="button"
      title="Preview game"
      aria-label={`Preview ${label} v${item.version}`}
      className="focus-visible:ring-ring/50 shrink-0 rounded-lg outline-none focus-visible:ring-[3px]"
      onClick={() => onPreview(item)}
    >
      {item.hasIcon && !broken ? (
        <img src={iconUrl} alt="" className="bg-muted size-8 rounded-lg border object-cover" onError={() => setBroken(true)} />
      ) : (
        <span className="bg-muted text-muted-foreground flex size-8 items-center justify-center rounded-lg border">
          <Play aria-hidden="true" className="size-3.5" />
        </span>
      )}
    </button>
  )
}
