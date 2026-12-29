import { useRef, useState } from 'react'

import type { CmsApi, RevisionList, RevisionListItem } from '@/shared/api'
import { errorMessage } from '@/shared/api'
import { useAsync, type AsyncResult } from '@/shared/hooks/useAsync'

/** History page size (spec 025, I12). */
export const HISTORY_PAGE = 20

/** The API's largest page (`limit` 1–200). */
const MAX_PAGE = 200

interface More {
  /** The first page these were loaded after: when it is read again, they are dropped. */
  readonly after: RevisionList | null
  readonly items: readonly RevisionListItem[]
}

export interface RevisionHistory {
  readonly first: AsyncResult<RevisionList>
  /** The first page and every page loaded since, newest first, each revision once. */
  readonly items: readonly RevisionListItem[]
  readonly total: number
  readonly loadingMore: boolean
  readonly moreError: string | null
  readonly showMore: () => void
  /** Reads the history again with as many revisions as are loaded now, so the pages shown stay (T013). */
  readonly reload: () => Promise<void>
}

/**
 * The revision history a page at a time (spec 025, FR-010). `reload()` (after a publish or rollback) reads again as
 * many revisions as are shown, in one page, so the list and the focus in it stay (T013).
 */
export function useRevisionHistory(api: CmsApi): RevisionHistory {
  // How many revisions the next read of the first page asks for: one page, or all those loaded when reloading.
  const firstLimit = useRef(HISTORY_PAGE)
  const first = useAsync(() => api.revisions.list({ limit: firstLimit.current, offset: 0 }), [api])
  const [more, setMore] = useState<More>({ after: null, items: [] })
  const [loadingMore, setLoadingMore] = useState(false)
  const [moreError, setMoreError] = useState<string | null>(null)

  const page = first.status === 'ready' ? first.data : null
  const extra = page !== null && more.after === page ? more.items : []
  // A revision made between two page reads shifts the offsets: keep each number once.
  const items = page === null ? [] : [...page.items, ...extra.filter((r) => !page.items.some((p) => p.number === r.number))]

  const showMore = () => {
    if (page === null || loadingMore) return
    setLoadingMore(true)
    setMoreError(null)
    api.revisions.list({ limit: HISTORY_PAGE, offset: page.items.length + extra.length }).then(
      (next) => {
        setMore({ after: page, items: [...extra, ...next.items] })
        setLoadingMore(false)
      },
      (error: unknown) => {
        setMoreError(errorMessage(error))
        setLoadingMore(false)
      },
    )
  }

  const reload = () => {
    // One more than loaded, so a revision the action just made doesn't push the last one shown off the page.
    firstLimit.current = Math.min(MAX_PAGE, Math.max(HISTORY_PAGE, items.length + 1))
    return first.reload()
  }

  return { first, items, total: page?.total ?? 0, loadingMore, moreError, showMore, reload }
}
