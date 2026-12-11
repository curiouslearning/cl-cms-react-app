import { lazy } from 'react'

/*
 * Every export is lazy (spec 004, T051): the start-up routes import this index for the Publish page, and anything it
 * re-exported statically would load at start-up with it.
 */

/** Lazy like every other section (Constitution VII, spec 004 T004): the page loads on first visit. */
export const PublishPage = lazy(() => import('./components/PublishPage').then((m) => ({ default: m.PublishPage })))

