import { Link } from 'react-router'

import { errorMessage, useApi, type HomeSummary } from '@/shared/api'
import { useAsync } from '@/shared/hooks/useAsync'
import { Button } from '@/shared/ui/button'
import { Muted } from '@/shared/ui/layout'
import { RouterLink } from '@/shared/ui/link'
import { LoadFailure } from '@/shared/ui/load-failure'
import { LoadState, PageHeader } from '@/shared/ui/page'

import { attentionItems, countCards } from '../model/homeWords'
import { AttentionList } from './AttentionList'
import { HomeCounts } from './HomeCounts'

/**
 * Git Issue 111 (R-51): what needs attention across the language library, games and the next publish, in one read
 * (`GET /api/home/summary`). Read only, for every role: every action happens on the page a link opens.
 */
export function HomePage() {
  const api = useApi()
  const summary = useAsync(() => api.home.summary(), [api])

  return (
    <>
      <PageHeader
        title="Home"
        description="What needs attention across the language library, games and the next publish."
        actions={
          <>
            <Button asChild variant="outline">
              <Link to="/upload">Upload content</Link>
            </Button>
            <Button asChild>
              <Link to="/publish">Go to Publish</Link>
            </Button>
          </>
        }
      />
      {summary.status === 'loading' ? (
        <LoadState />
      ) : summary.status === 'error' ? (
        <LoadFailure
          message={`Couldn't load the home page: ${errorMessage(summary.error)}`}
          onRetry={summary.reload}
          retryLabel="Try again: load the home page"
        />
      ) : (
        <HomeContent summary={summary.data} />
      )}
    </>
  )
}

/** The loaded page: the empty state with no languages at all, else its parts. */
function HomeContent({ summary }: { readonly summary: HomeSummary }) {
  const { draft, active, retired } = summary.counts.languages
  if (draft + active + retired === 0) {
    return (
      <Muted>
        There are no languages yet. They are added and listed on <RouterLink to="/languages">Languages</RouterLink>.
      </Muted>
    )
  }
  return (
    <>
      <HomeCounts cards={countCards(summary)} />
      <AttentionList items={attentionItems(summary)} />
    </>
  )
}
