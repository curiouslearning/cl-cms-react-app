import Box from '@mui/material/Box'

import { errorMessage, useApi, type Language } from '@/shared/api'
import { useAsync } from '@/shared/hooks/useAsync'
import { Muted } from '@/shared/ui/layout'
import { RouterLink } from '@/shared/ui/link'
import { LoadFailure } from '@/shared/ui/load-failure'
import { Notice } from '@/shared/ui/notice'
import { LoadState } from '@/shared/ui/page'
import { SectionCard } from '@/shared/ui/section-card'

import { splitApps } from '../model/appRows'
import { LanguageAppRow } from './LanguageAppRow'

/** The status notice (AC8): a language in one of these statuses is not published, whatever its apps. */
const UNPUBLISHED_STATUS: Partial<Record<Language['status'], string>> = {
  draft: 'This language is a draft: it is not published while it is in that status. You can still set up its apps.',
  retired: 'This language is retired: it is not published while it is in that status. You can still set up its apps.',
}

/**
 * The Apps tab of a language (spec 024, CLT-214): the apps that have a lang pack in it, what goes live with each and
 * why one can't, then the removed ones. Changes go live only after Publish (AC12).
 */
export function LanguageAppsTab({ language }: { readonly language: Language }) {
  const api = useApi()
  const result = useAsync(() => api.languageApps.list(language.code), [api, language.code])
  const statusNotice = UNPUBLISHED_STATUS[language.status]

  return (
    <>
      <Box sx={{ display: 'grid', gap: 1.5, mb: 2 }}>
        <Muted>
          Changes here go live for app users only after the next Publish. <RouterLink to="/publish">Go to Publish</RouterLink>
        </Muted>
        {statusNotice ? (
          <Notice tone="info" role="note">
            {statusNotice}
          </Notice>
        ) : null}
      </Box>
      {result.status === 'loading' ? (
        <LoadState />
      ) : result.status === 'error' ? (
        <LoadFailure message={errorMessage(result.error)} onRetry={result.reload} retryLabel="Try again loading the apps" />
      ) : result.data.apps.length === 0 ? (
        <SectionCard title="Apps">
          <Muted>
            This language has no lang packs yet, so it has no apps. <RouterLink to="/upload">Upload a lang pack</RouterLink>
          </Muted>
        </SectionCard>
      ) : (
        <AppLists language={language} apps={result.data.apps} visibleCount={result.data.visibleCount} />
      )}
    </>
  )
}

function AppLists({
  language,
  apps,
  visibleCount,
}: {
  readonly language: Language
  readonly apps: Parameters<typeof splitApps>[0]
  readonly visibleCount: number
}) {
  const { listed, removed } = splitApps(apps)
  return (
    <>
      {visibleCount === 0 ? (
        <Box sx={{ mb: 2 }}>
          <Notice tone="error" role="note">
            No app is visible: {language.displayName} will not be published until at least one app is visible.
          </Notice>
        </Box>
      ) : null}
      <SectionCard title="Apps">
        {listed.length === 0 ? (
          <Muted>Every app of this language is removed.</Muted>
        ) : (
          <Box component="ol" aria-label="Apps in order" sx={{ listStyle: 'none', m: 0, p: 0 }}>
            {listed.map((app) => (
              <LanguageAppRow key={app.appKey} app={app} />
            ))}
          </Box>
        )}
      </SectionCard>
      {removed.length > 0 ? (
        <SectionCard title="Removed">
          <Muted>Removed apps stay out of this language, even when new packs are uploaded.</Muted>
          <Box component="ul" aria-label="Removed apps" sx={{ listStyle: 'none', m: 0, p: 0 }}>
            {removed.map((app) => (
              <LanguageAppRow key={app.appKey} app={app} />
            ))}
          </Box>
        </SectionCard>
      ) : null}
    </>
  )
}
