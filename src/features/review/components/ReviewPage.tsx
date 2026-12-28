import { useState } from 'react'

import { useCurrentUser } from '@/features/auth'
import { errorMessage, useApi } from '@/shared/api'
import { useAsync } from '@/shared/hooks/useAsync'
import { Muted, Row } from '@/shared/ui/layout'
import { LoadFailure } from '@/shared/ui/load-failure'
import { NativeSelect } from '@/shared/ui/native-select'
import { LoadState, PageHeader } from '@/shared/ui/page'

import { ReviewAssets } from './ReviewAssets'
import { ReviewGames } from './ReviewGames'

/**
 * The one page of an outside reviewer (Git Issue 61, R-59): the assets (asset reviewer) or the games (game reviewer) of
 * the languages an admin gave them. Read only: recording a verdict comes with review assignments (Git Issue 62).
 */
export function ReviewPage() {
  const api = useApi()
  const { role } = useCurrentUser()
  const languages = useAsync(() => api.review.languages(), [api])
  const [chosen, setChosen] = useState<string | null>(null)
  const forGames = role === 'game-reviewer'
  const mine = languages.status === 'ready' ? languages.data : []
  const language = mine.find((l) => l.code === chosen) ?? mine[0]

  return (
    <>
      <PageHeader
        title="Review"
        description={
          forGames
            ? 'The games switched on in the languages you review.'
            : 'The letters, words, syllables and sentences of the languages you review, with their pictures and recordings.'
        }
        actions={
          language ? (
            <Row>
              <Muted>Language</Muted>
              <NativeSelect compact aria-label="Language" value={language.code} onChange={(e) => setChosen(e.target.value)}>
                {mine.map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.displayName} ({l.code})
                  </option>
                ))}
              </NativeSelect>
            </Row>
          ) : undefined
        }
      />
      {languages.status === 'loading' ? (
        <LoadState />
      ) : languages.status === 'error' ? (
        <LoadFailure
          message={`Couldn't load your languages: ${errorMessage(languages.error)}`}
          onRetry={languages.reload}
          retryLabel="Try again: load your languages"
        />
      ) : !language ? (
        <Muted>No language is assigned to you yet. Ask your contact at Curious Learning to add one.</Muted>
      ) : forGames ? (
        <ReviewGames language={language} />
      ) : (
        <ReviewAssets language={language} />
      )}
    </>
  )
}
