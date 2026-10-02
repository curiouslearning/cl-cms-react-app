import { useLocation, useNavigate, useRouteError } from 'react-router'

import { Button } from '@/shared/ui/button'

import { reloadPage } from './reload'
import { describeRouteError, type RouteErrorInfo } from './routeError'

export type RouteErrorVariant =
  /** Inside the signed-in layout: the header and navigation stay usable. */
  | 'section'
  /** Around everything: replaces the whole page. */
  | 'page'

const CHUNK_TEXT =
  "Its code couldn't be downloaded. A newer version of the CMS may have been released, or your connection dropped. Reload the page to continue."

function heading(info: RouteErrorInfo, variant: RouteErrorVariant): string {
  switch (info.kind) {
    case 'chunk':
      return variant === 'section' ? "This section couldn't be loaded" : "The CMS couldn't be loaded"
    case 'render':
      return variant === 'section' ? 'Something went wrong while showing this section' : 'Something went wrong'
    default: {
      const exhaustive: never = info
      return exhaustive
    }
  }
}

/** The router's `errorElement` (FR-004 to FR-007): explains the failure and offers a way out. */
export function RouteErrorPage({ variant }: { readonly variant: RouteErrorVariant }) {
  const info = describeRouteError(useRouteError())
  const navigate = useNavigate()
  const location = useLocation()
  // A same-address navigation clears the router's error and renders the section again without a reload (research
  // §R3). A failed chunk can't be retried in place, because React.lazy keeps the rejected import.
  const canTryAgain = variant === 'section' && info.kind === 'render'

  const body = (
    <section aria-labelledby="route-error-title" className="flex flex-col items-start gap-3">
      <h1 id="route-error-title" className="text-lg font-semibold">
        {heading(info, variant)}
      </h1>
      <p role="alert" className="text-muted-foreground text-sm">
        {info.kind === 'chunk' ? CHUNK_TEXT : info.message}
      </p>
      <div className="flex flex-wrap gap-2">
        {canTryAgain ? (
          <Button
            onClick={() => void navigate(`${location.pathname}${location.search}${location.hash}`, { replace: true })}
          >
            Try again
          </Button>
        ) : null}
        <Button variant={canTryAgain ? 'outline' : 'default'} onClick={() => reloadPage()}>
          Reload page
        </Button>
      </div>
    </section>
  )

  if (variant === 'section') return body
  return (
    <main className="mx-auto flex max-w-lg flex-col gap-4 px-6 py-16">
      <p className="text-muted-foreground text-sm font-semibold">Curious Reader · Content CMS</p>
      {body}
    </main>
  )
}
