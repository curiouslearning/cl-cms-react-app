import { Muted } from '@/shared/ui/layout'

import type { Pick } from '../model/activityLibrary'

/** The detail panel's content for the pick (Git Issue #46); the details of each tier follow in T004 to T006. */
export function ActivityDetail({ pick }: { readonly pick: Pick }) {
  return pick.kind === 'none' ? <Muted>Pick a game, a book or a language to see its details.</Muted> : null
}
