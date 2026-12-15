import { useMemo, useRef } from 'react'
import { useSearchParams } from 'react-router'

import { errorMessage, useApi } from '@/shared/api'
import { useAsync } from '@/shared/hooks/useAsync'
import { Muted } from '@/shared/ui/layout'
import { ListDetailLayout } from '@/shared/ui/list-detail'
import { LoadFailure } from '@/shared/ui/load-failure'
import { LoadState, PageHeader } from '@/shared/ui/page'
import { SectionCard } from '@/shared/ui/section-card'

import { readPick } from '../model/activityLibrary'
import { ActivityDetail } from './ActivityDetail'
import { ActivityTree } from './ActivityTree'
import { PendingPickContext, type PendingPick } from './pickCount'

/**
 * Git Issue #46 (F6): every game in three tiers (engine, book, language) beside the detail of the picked node. Read
 * only, for every role: changes are made on Content versions, Upload content and the requirements screens.
 */
export function ActivityLibraryPage() {
  const api = useApi()
  const [search] = useSearchParams()
  const pick = readPick(search)
  const tree = useAsync(() => api.activityLibrary.tree(), [api])
  // A pick made in the tree and not yet answered by the details: their next heading takes focus (not after a pick read
  // from the address, and not the previous node's heading, which is still on screen when the pick happens).
  const pendingPick = useRef(false)
  const pending = useMemo<PendingPick>(
    () => ({
      take: () => {
        const was = pendingPick.current
        pendingPick.current = false
        return was
      },
      mark: () => {
        pendingPick.current = true
      },
    }),
    [],
  )

  return (
    <>
      <PageHeader
        title="Activity library"
        description="Every game in three tiers: the engine, its books, and their languages, with versions, settings and requirements. Read only: changes are made on Content versions and Upload content."
      />
      {tree.status === 'loading' ? (
        <LoadState />
      ) : tree.status === 'error' ? (
        <LoadFailure
          message={`Couldn't load the activity library: ${errorMessage(tree.error)}`}
          onRetry={tree.reload}
          retryLabel="Try again: load the activity library"
        />
      ) : tree.data.engines.length === 0 ? (
        <Muted>Nothing is uploaded or reserved yet.</Muted>
      ) : (
        <ListDetailLayout
          // The detail holds wide tables (versions, the library check), so it gets the larger share.
          sx={(theme) => ({
            gridTemplateColumns: 'minmax(260px, 2fr) minmax(0, 3fr)',
            [theme.breakpoints.down('lg')]: { gridTemplateColumns: 'minmax(0, 1fr)' },
          })}
          list={
            <SectionCard title="Games" padding="compact">
              <ActivityTree engines={tree.data.engines} current={pick} onPick={pending.mark} />
            </SectionCard>
          }
          detailLabel="Details"
          detail={
            <PendingPickContext.Provider value={pending}>
              <ActivityDetail pick={pick} />
            </PendingPickContext.Provider>
          }
        />
      )}
    </>
  )
}
