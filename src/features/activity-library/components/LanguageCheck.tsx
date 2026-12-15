import { errorMessage, useApi } from '@/shared/api'
import { useAsync } from '@/shared/hooks/useAsync'
import { Muted } from '@/shared/ui/layout'
import { LoadFailure } from '@/shared/ui/load-failure'
import { LoadState } from '@/shared/ui/page'

import { checkFromRequirements } from '../model/activityLibrary'
import { isMissing } from './isMissing'
import { LibraryCheck } from './LibraryCheck'

/**
 * The check path (Git Issue #75, US6; decided 2026-12-15): a language checked against the game's (and the book's) lists
 * in force through `GET …/check`, for a language with no versions of the game or no app for it. Reads only.
 */
export function LanguageCheck({
  engineSlug,
  bookSlug,
  langCode,
}: {
  readonly engineSlug: string
  readonly bookSlug: string | null
  readonly langCode: string
}) {
  const api = useApi()
  const check = useAsync(() => api.requirements.check({ engineSlug, coreSlug: bookSlug }, langCode), [api, engineSlug, bookSlug, langCode])
  if (check.status === 'loading') return <LoadState />
  if (check.status === 'error') {
    if (isMissing(check.error)) return <Muted>{`No check: “${langCode}” isn’t in the languages list, or the game or book isn’t known.`}</Muted>
    return (
      <LoadFailure
        message={`Couldn't check the language: ${errorMessage(check.error)}`}
        onRetry={check.reload}
        retryLabel="Try again: check the language"
      />
    )
  }
  return <LibraryCheck check={checkFromRequirements(check.data)} langCode={langCode} />
}
