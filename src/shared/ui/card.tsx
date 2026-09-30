import type { ComponentProps } from 'react'

import { cn } from '@/shared/lib/utils'

function Card({ className, ...props }: ComponentProps<'section'>) {
  return (
    <section
      data-slot="card"
      className={cn('bg-card text-card-foreground mb-4 flex flex-col gap-3 rounded-xl border p-4 shadow-xs', className)}
      {...props}
    />
  )
}

function CardTitle({ className, ...props }: ComponentProps<'h2'>) {
  return <h2 data-slot="card-title" className={cn('text-base font-semibold', className)} {...props} />
}

function CardDescription({ className, ...props }: ComponentProps<'p'>) {
  return <p data-slot="card-description" className={cn('text-muted-foreground text-sm', className)} {...props} />
}

export { Card, CardDescription, CardTitle }
