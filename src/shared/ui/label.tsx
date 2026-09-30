import type { ComponentProps } from 'react'

import { cn } from '@/shared/lib/utils'

function Label({ className, ...props }: ComponentProps<'label'>) {
  return (
    <label
      data-slot="label"
      className={cn(
        'text-muted-foreground flex items-center gap-2 text-xs font-medium select-none peer-disabled:opacity-50',
        className,
      )}
      {...props}
    />
  )
}

export { Label }
