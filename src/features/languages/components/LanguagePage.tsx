import Box from '@mui/material/Box'
import Tab from '@mui/material/Tab'
import Tabs from '@mui/material/Tabs'
import { useId } from 'react'
import { useParams, useSearchParams } from 'react-router'

import { canEdit, useCurrentUser } from '@/features/auth'
import { errorMessage, LANGUAGE_STATES_PATH, useApi, type Language } from '@/shared/api'
import { useAsync } from '@/shared/hooks/useAsync'
import { useStateMachine } from '@/shared/hooks/useStateMachine'
import { stateLabel } from '@/shared/lib/stateConfig'
import { Button } from '@/shared/ui/button'
import { Code, Muted } from '@/shared/ui/layout'
import { RouterLink } from '@/shared/ui/link'
import { LoadFailure } from '@/shared/ui/load-failure'
import { LoadState, PageHeader } from '@/shared/ui/page'
import { SectionCard } from '@/shared/ui/section-card'
import { StatusChip } from '@/shared/ui/status-chip'
import { Link } from 'react-router'

import { statusTone } from '../model/statusTone'
import { LanguageAppsTab } from './LanguageAppsTab'

type TabId = 'apps' | 'details'

/**
 * A language's page (spec 024, CLT-214): the Apps tab (its app list, the default) and the Details tab (what it is,
 * with a link to the edit form for editors). `?tab=details` opens Details, so each tab has a link (D6).
 */
export function LanguagePage() {
  const api = useApi()
  const code = useParams()['code'] ?? ''
  const [params, setParams] = useSearchParams()
  const tab: TabId = params.get('tab') === 'details' ? 'details' : 'apps'
  // D7 (research R4): the language comes from the list the app already reads.
  const languages = useAsync(() => api.languages.list(), [api])
  const base = useId()

  const back = (
    <RouterLink to="/languages" variant="body2">
      All languages
    </RouterLink>
  )

  if (languages.status === 'loading') return <LoadState />
  if (languages.status === 'error') {
    return (
      <>
        <PageHeader title="Language" actions={back} />
        <LoadFailure message={errorMessage(languages.error)} onRetry={languages.reload} retryLabel="Try again loading the language" />
      </>
    )
  }
  const language = languages.data.find((l) => l.code === code)
  if (!language) {
    return (
      <>
        <PageHeader title="Language not found" actions={back} />
        <Muted>
          There is no language with the code <Code>{code}</Code>.
        </Muted>
      </>
    )
  }

  return (
    <>
      <PageHeader eyebrow="Language" title={language.displayName} description={<Code>{language.code}</Code>} actions={back} />
      <Tabs
        value={tab}
        onChange={(_event, next: TabId) => setParams(next === 'apps' ? {} : { tab: next })}
        aria-label="Language sections"
        sx={{ mb: 2, borderBottom: 1, borderColor: 'divider' }}
      >
        <Tab value="apps" label="Apps" id={`${base}-tab-apps`} aria-controls={`${base}-panel`} sx={{ textTransform: 'none' }} />
        <Tab value="details" label="Details" id={`${base}-tab-details`} aria-controls={`${base}-panel`} sx={{ textTransform: 'none' }} />
      </Tabs>
      <Box role="tabpanel" id={`${base}-panel`} aria-labelledby={`${base}-tab-${tab}`}>
        {/* Keyed by language: a save still running for one language never shows on, or writes into, another (T013). */}
        {tab === 'apps' ? <LanguageAppsTab key={language.code} language={language} /> : <LanguageDetails language={language} />}
      </Box>
    </>
  )
}

/** The Details tab: what the language is, and a link to the existing edit form for editors (AC "Details tab"). */
function LanguageDetails({ language }: { readonly language: Language }) {
  const user = useCurrentUser()
  const states = useStateMachine(LANGUAGE_STATES_PATH)
  const status = states.status === 'ready' ? stateLabel(states.data, language.status) : language.status
  const rows: readonly (readonly [string, React.ReactNode])[] = [
    ['Name', language.displayName],
    ['Native name', language.displayNameNative || '—'],
    ['Code', <Code key="code">{language.code}</Code>],
    ['Script', language.script],
    ['Direction', language.direction === 'rtl' ? 'Right to left' : 'Left to right'],
    ['Status', <StatusChip key="status" tone={statusTone(language.status)}>{status}</StatusChip>],
  ]
  return (
    <SectionCard
      title="Details"
      action={
        canEdit(user.role) ? (
          <Button asChild variant="outline" size="sm">
            {/* The form returns here after Cancel or a save (spec 077, US3). */}
            <Link to={`/languages/${encodeURIComponent(language.code)}/edit`} state={{ from: `/languages/${encodeURIComponent(language.code)}` }}>
              Edit language
            </Link>
          </Button>
        ) : undefined
      }
    >
      <Box component="dl" sx={{ display: 'grid', gridTemplateColumns: 'max-content 1fr', columnGap: 3, rowGap: 1, m: 0 }}>
        {rows.map(([term, value]) => (
          <Box key={term} sx={{ display: 'contents' }}>
            <Box component="dt" sx={{ color: 'text.secondary' }}>
              {term}
            </Box>
            <Box component="dd" sx={{ m: 0 }}>
              {value}
            </Box>
          </Box>
        ))}
      </Box>
      {language.description ? <Muted>{language.description}</Muted> : null}
    </SectionCard>
  )
}
