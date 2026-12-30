import { Button } from './button'

export interface PagerButtonProps {
  readonly label: 'Previous' | 'Next'
  /** There is no such page. */
  readonly disabled: boolean
  readonly onClick: () => void
}

/** "Previous" or "Next" of a list in pages. Stays focusable at the ends (`aria-disabled`), so focus is not lost when the last page is reached. */
export function PagerButton({ label, disabled, onClick }: PagerButtonProps) {
  return (
    <Button variant="outline" size="sm" aria-disabled={disabled || undefined} onClick={() => (disabled ? undefined : onClick())}>
      {label}
    </Button>
  )
}
