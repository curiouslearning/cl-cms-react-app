import { Outlet } from 'react-router'

import { useCurrentUser } from '@/features/auth'

import { NotFoundPage } from './lazyPages'

/** Layout route: without the permission there are no review assignments, so their addresses are not found (Git Issue 62). */
export function RequireReviewAssignments() {
  return useCurrentUser().canUseReviewAssignments ? <Outlet /> : <NotFoundPage />
}
