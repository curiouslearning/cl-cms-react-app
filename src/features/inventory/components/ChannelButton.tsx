import type { InventoryItem } from '@/shared/api'
import { badgeVariants } from '@/shared/ui/badge'
import { cn } from '@/shared/lib/utils'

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
    <button
      type="button"
      title={`Click to ${action}`}
      aria-label={`${item.status}: ${action} — ${label} v${item.version}`}
      className={cn(
        badgeVariants({ variant: production ? 'success' : 'warning' }),
        'cursor-pointer outline-offset-1 hover:outline hover:outline-1 focus-visible:outline-2',
      )}
      onClick={() => onToggle(item)}
    >
      {item.status}
    </button>
  )
}
