import { navItemsFor } from '@/features/auth'
import type { Role } from '@/shared/api'

import { SECTION_LOADERS } from './pages/sectionLoaders'

type Loader = () => Promise<unknown>
type Schedule = (task: () => void) => void

/** The confirmation dialog's code (shared with `ConfirmProvider` through the module cache). */
export const loadConfirmDialog: Loader = () => import('@/shared/ui/confirm-dialog')

/** Runs `task` when the browser is idle (or soon, where `requestIdleCallback` is missing). */
const whenIdle: Schedule = (task) => {
  if (typeof window.requestIdleCallback === 'function') window.requestIdleCallback(() => task(), { timeout: 5000 })
  else window.setTimeout(task, 1000)
}

/**
 * Starts downloading code the person will likely need next, once the browser is idle (spec 004, T041). Nothing here
 * is in the start-up bundle: the signed-in shell calls it after it renders. A failed prefetch is ignored; the real
 * load later shows its own error screen with a retry.
 */
export function prefetch(loaders: readonly Loader[], schedule: Schedule = whenIdle): void {
  schedule(() => {
    for (const load of loaders) void load().catch(() => undefined)
  })
}

/** The confirmation dialog, then the sections in the person's side navigation. */
export function likelyNext(role: Role): Loader[] {
  const sections = navItemsFor(role).flatMap((item) => {
    const load = SECTION_LOADERS[item.path]
    return load ? [load] : []
  })
  return [loadConfirmDialog, ...sections]
}
