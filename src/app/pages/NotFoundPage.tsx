import { Link } from 'react-router'

export function NotFoundPage() {
  return (
    <section className="flex flex-col items-start gap-2">
      <h1 className="text-lg font-semibold">Page not found</h1>
      <p className="text-muted-foreground text-sm">There is no CMS page at this address.</p>
      <Link to="/" className="text-primary text-sm underline underline-offset-4">
        Go to the CMS home
      </Link>
    </section>
  )
}
