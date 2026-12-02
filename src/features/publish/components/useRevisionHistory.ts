import { useState } from 'react'

import type { CmsApi, RevisionList, RevisionListItem } from '@/shared/api'
import { errorMessage } from '@/shared/api'
import { useAsync, type AsyncResult } from '@/shared/hooks/useAsync'

/** History page size (spec 025, I12). */
export const HISTORY_PAGE = 20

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
}

/**
 * The revision history a page at a time (spec 025, FR-010): the first page reloads with `first.reload()` (after a
 * publish or rollback), which drops the pages loaded after it.
 */
export function useRevisionHistory(api: CmsApi): RevisionHistory {
  const first = useAsync(() => api.revisions.list({ limit: HISTORY_PAGE, offset: 0 }), [api])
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

  return { first, items, total: page?.total ?? 0, loadingMore, moreError, showMore }
}
