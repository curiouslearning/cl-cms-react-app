/** Stands in for a section until its feature lands (removed once every section exists). */
export function PlaceholderPage({ title }: { readonly title: string }) {
  return (
    <section>
      <h1 className="text-lg font-semibold">{title}</h1>
      <p className="text-muted-foreground text-sm">Coming soon.</p>
    </section>
  )
}
