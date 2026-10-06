import { lazy } from 'react'

export { DeliveryBanner } from './components/DeliveryBanner'
export { DeliveryStatusProvider } from './components/DeliveryStatusProvider'

/**
 * Lazy like every other section (Constitution VII, spec 004 T004): the banner above is part of the signed-in shell,
 * but the page itself loads on first visit.
 */
export const PublishPage = lazy(() => import('./components/PublishPage').then((m) => ({ default: m.PublishPage })))
