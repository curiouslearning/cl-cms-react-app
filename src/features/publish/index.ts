import { lazy } from 'react'

/*
 * Every export is lazy (spec 004, T051): the start-up routes import this index for the Publish page, and anything it
 * re-exported statically would load at start-up with it.
 */

/** The delivery status every signed-in page shows; render it inside a Suspense boundary. */
export const DeliveryStatusProvider = lazy(() =>
  import('./components/DeliveryStatusProvider').then((m) => ({ default: m.DeliveryStatusProvider })),
)

/** Lazy like every other section (Constitution VII, spec 004 T004): the page loads on first visit. */
export const PublishPage = lazy(() => import('./components/PublishPage').then((m) => ({ default: m.PublishPage })))

/**
 * The banner in the signed-in shell, lazy too (spec 004, T027): its status arrives asynchronously anyway, so its code
 * loads alongside it and stays out of the start-up bundle.
 */
export const DeliveryBanner = lazy(() => import('./components/DeliveryBanner').then((m) => ({ default: m.DeliveryBanner })))
