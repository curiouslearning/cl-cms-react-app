import Box from '@mui/material/Box'

import { useApi, type ActivityLangApp } from '@/shared/api'
import { useAsync } from '@/shared/hooks/useAsync'
import { Code, Muted, Row } from '@/shared/ui/layout'
import { RouterLink } from '@/shared/ui/link'
import { LoadState } from '@/shared/ui/page'

import { APP_STATE_LABELS, appProblemText, KIND_LABELS, languageAssetsPath, languageName } from '../model/activityLibrary'
import { DetailFailure, DetailHeading, Facts, Part } from './DetailParts'
import { isMissing } from './isMissing'
import { LanguageCheck } from './LanguageCheck'
import { LibraryCheck } from './LibraryCheck'
import { VersionsTable } from './VersionsTable'

function App({ app, langCode, name }: { readonly app: ActivityLangApp | null; readonly langCode: string; readonly name: string }) {
  if (app === null) return <Muted>This language’s app list has no app for it.</Muted>
  return (
    <>
      <Facts
        facts={[
          ['Title', app.title],
          ['State', APP_STATE_LABELS[app.state]],
          ['Next Publish', app.visible ? 'Ships it' : 'Doesn’t ship it'],
        ]}
      />
      {app.problems.length > 0 ? (
        <Box component="ul" aria-label="Problems" sx={{ typography: 'body2', my: 1, pl: 3 }}>
          {app.problems.map((problem, i) => (
            <li key={i}>{appProblemText(problem)}</li>
          ))}
        </Box>
      ) : null}
      <Muted>
        Editors turn the app on or off and retitle it on <RouterLink to={`/languages/${encodeURIComponent(langCode)}`}>{`${name}’s app list`}</RouterLink>.
      </Muted>
    </>
  )
}

/**
 * One language tier: its versions, the language's app and the library check (Git Issue #46, US4). A language with no
 * versions of the game, or no app for it, is checked through the requirements check (the check path, Git Issue #75).
 */
export function LanguageDetail({
  engineSlug,
  bookSlug,
  langCode,
}: {
  readonly engineSlug: string
  readonly bookSlug: string | null
  readonly langCode: string
}) {
  const api = useApi()
  const detail = useAsync(() => api.activityLibrary.language(engineSlug, langCode, bookSlug), [api, engineSlug, langCode, bookSlug])
  if (detail.status === 'loading') return <LoadState />
  if (detail.status === 'error') {
    const failure = (
      <DetailFailure
        error={detail.error}
        notFound={`No “${langCode}” versions for this ${bookSlug === null ? 'game' : 'book'}.`}
        onRetry={detail.reload}
      />
    )
    if (!isMissing(detail.error)) return failure
    return (
      <>
        {failure}
        <Part title="Library check">
          <LanguageCheck engineSlug={engineSlug} bookSlug={bookSlug} langCode={langCode} />
        </Part>
      </>
    )
  }
  const tier = detail.data
  const name = tier.language.displayName ?? tier.language.code
  return (
    <>
      <DetailHeading title={languageName(tier.language.code, tier.language.displayName)}>
        <Row gap={1}>
          <Muted>{tier.book === null ? tier.engine.title : `${tier.book.title} · ${tier.engine.title}`}</Muted>
          <Code>{tier.language.code}</Code>
          <Muted>{KIND_LABELS[tier.engine.kind]}</Muted>
        </Row>
      </DetailHeading>
      <Part title="App">
        <App app={tier.app} langCode={tier.language.code} name={name} />
      </Part>
      <Part title="Library check">
        {tier.library === null ? (
          <LanguageCheck engineSlug={engineSlug} bookSlug={bookSlug} langCode={tier.language.code} />
        ) : (
          <LibraryCheck check={tier.library} langCode={tier.language.code} />
        )}
        <Muted>
          Every published app of the language, with the download size:{' '}
          <RouterLink to={languageAssetsPath(tier.language.code, engineSlug, bookSlug)}>{`${name}’s language assets`}</RouterLink>
        </Muted>
      </Part>
      <Part title="Language versions">
        <VersionsTable versions={tier.versions} />
      </Part>
    </>
  )
}
