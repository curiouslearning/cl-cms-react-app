import type { InventoryItem } from '@/shared/api'
import { Badge } from '@/shared/ui/badge'

interface ChannelButtonProps {
  readonly item: InventoryItem
  readonly label: string
  readonly onToggle: (item: InventoryItem) => void
}

/** The channel badge as a button: promotes development items, demotes production ones. */
export function ChannelButton({ item, label, onToggle }: ChannelButtonProps) {
  const production = item.status === 'production'
  const action = production ? 'demote to development' : 'promote to production'
  return (
    <Badge
      variant={production ? 'success' : 'warning'}
      title={`Click to ${action}`}
      aria-label={`${item.status}: ${action} — ${label} v${item.version}`}
      onClick={() => onToggle(item)}
    >
      {item.status}
    </Badge>
  )
}
