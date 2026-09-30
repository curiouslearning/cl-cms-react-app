import type { ReactNode } from 'react'

/** Page heading used by every section. */
export function PageHeader({ title, children }: { readonly title: string; readonly children?: ReactNode }) {
  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
      <h1 className="text-xl font-semibold tracking-tight">{title}</h1>
      {children}
    </div>
  )
}

/** "Loading…" / error placeholder for a section's data. */
export function LoadState({ error }: { readonly error?: string | undefined }) {
  if (error !== undefined) {
    return (
      <p role="alert" className="text-destructive text-sm">
        {error}
      </p>
    )
  }
  return (
    <p role="status" className="text-muted-foreground text-sm">
      Loading…
    </p>
  )
}
