import Box from '@mui/material/Box'
import Tab from '@mui/material/Tab'
import Tabs from '@mui/material/Tabs'
import { useCallback, useEffect, useId, useMemo, useRef } from 'react'
import { useSearchParams } from 'react-router'

import { RequireLanguage } from '@/features/current-language'
import { errorMessage, useApi, type Language } from '@/shared/api'
import { useAsync } from '@/shared/hooks/useAsync'
import { LoadFailure } from '@/shared/ui/load-failure'

import { ASSET_TABS, type AssetTabId } from '../model/assetTypes'
import { parseView, withTab, writeView, type LibraryView } from '../model/libraryParams'
import { LibraryHeader } from './LibraryHeader'

/** `/library` (spec 016): one page for a language's letters, phonemes, syllables, words and sentences. */
export function LibraryPage() {
  return (
    <>
      <LibraryHeader />
      <RequireLanguage>{(language) => <Library language={language} />}</RequireLanguage>
    </>
  )
}

function Library({ language }: { readonly language: Language }) {
  const api = useApi()
  const base = useId()
  const [params, setParams] = useSearchParams()
  const view = useMemo(() => parseView(params), [params])

  /** Writes the view to the URL: a new history entry for the tab and the selection, a replaced one for the rest. */
  const show = useCallback(
    (next: LibraryView, replace: boolean) => {
      setParams(writeView(next), { replace })
    },
    [setParams],
  )

  // Another language: its page 1, nothing selected (FR-005). The first render keeps what the link says.
  const shownFor = useRef(language.code)
  useEffect(() => {
    if (shownFor.current === language.code) return
    shownFor.current = language.code
    if (view.page !== 1 || view.asset !== null) show({ ...view, page: 1, asset: null }, true)
  }, [language.code, show, view])

  const summary = useAsync(() => api.library.summary(language.code), [api, language.code])

  return (
    <>
      <Tabs
        value={view.tab}
        onChange={(_event, tab: AssetTabId) => show(withTab(view, tab), false)}
        aria-label="Asset types"
        selectionFollowsFocus
        variant="scrollable"
        scrollButtons={false}
        sx={{ mb: 2, borderBottom: 1, borderColor: 'divider' }}
      >
        {ASSET_TABS.map((tab) => (
          <Tab
            key={tab.id}
            value={tab.id}
            id={`${base}-tab-${tab.id}`}
            aria-controls={`${base}-panel`}
            label={
              <>
                {tab.label}
                {summary.status === 'ready' ? (
                  <>
                    {' '}
                    <Box component="span" sx={{ typography: 'mono', color: 'text.secondary' }}>
                      {String(summary.data.counts[tab.type].total)}
                    </Box>
                  </>
                ) : null}
              </>
            }
            sx={{ textTransform: 'none' }}
          />
        ))}
      </Tabs>
      {summary.status === 'error' ? (
        <Box sx={{ mb: 1.5 }}>
          <LoadFailure message={`Couldn't load the counts: ${errorMessage(summary.error)}`} onRetry={summary.reload} />
        </Box>
      ) : null}
      <Box role="tabpanel" id={`${base}-panel`} aria-labelledby={`${base}-tab-${view.tab}`} />
    </>
  )
}
