import { useApi } from '@/shared/api'
import { useAsync } from '@/shared/hooks/useAsync'
import { loadPickableLanguages } from '@/shared/hooks/usePickableLanguages'
import { Muted } from '@/shared/ui/layout'
import { LoadState } from '@/shared/ui/page'

import { languageName } from '../model/activityLibrary'
import { DetailHeading, Part } from './DetailParts'
import { LanguageCheck } from './LanguageCheck'

/**
 * A language node with no versions of the game or book (Git Issue #75, US6): a detail heading like any picked node's
 * (named from the pickable languages, or the code alone), so a pick lands focus on it, the "no versions" line under it,
 * and the language's library check.
 */
export function NoVersions({
  engineSlug,
  bookSlug,
  langCode,
}: {
  readonly engineSlug: string
  readonly bookSlug: string | null
  readonly langCode: string
}) {
  const api = useApi()
  const languages = useAsync(() => loadPickableLanguages(api), [api])
  if (languages.status === 'loading') return <LoadState />
  const displayName = languages.status === 'ready' ? (languages.data.find((l) => l.code === langCode)?.displayName ?? null) : null
  return (
    <>
      <DetailHeading title={languageName(langCode, displayName)}>
        <Muted>{`No “${langCode}” versions for this ${bookSlug === null ? 'game' : 'book'}.`}</Muted>
      </DetailHeading>
      <Part title="Library check">
        <LanguageCheck engineSlug={engineSlug} bookSlug={bookSlug} langCode={langCode} />
      </Part>
    </>
  )
}
