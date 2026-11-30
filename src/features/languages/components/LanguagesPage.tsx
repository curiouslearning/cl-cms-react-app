import { useEffect, useRef, useState } from 'react'
import { Link, Outlet, useMatch, useNavigate } from 'react-router'

import { canEdit, useCurrentUser } from '@/features/auth'
import { useRefreshLanguages } from '@/features/current-language'
import { errorMessage, LANGUAGE_STATES_PATH, useApi, type LanguageWithCounts } from '@/shared/api'
import { useAsync } from '@/shared/hooks/useAsync'
import { useStateMachine } from '@/shared/hooks/useStateMachine'
import { stateLabel } from '@/shared/lib/stateConfig'
import { Button } from '@/shared/ui/button'
import { Card, CardDescription, CardTitle } from '@/shared/ui/card'
import { Code, Muted, Row, VisuallyHidden } from '@/shared/ui/layout'
import { StatusChip } from '@/shared/ui/status-chip'
import { useConfirm } from '@/shared/ui/confirm-context'
import { RouterLink } from '@/shared/ui/link'
import { LoadFailure } from '@/shared/ui/load-failure'
import { LoadState, PageHeader } from '@/shared/ui/page'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/shared/ui/table'
import { useToast } from '@/shared/ui/toast-context'

import { ALL, filterByStatus, type StatusFilter } from '../model/statusFilter'
import { statusTone } from '../model/statusTone'
import { LanguageRowActions } from './LanguageRowActions'
import { LanguageStatusFilter } from './LanguageStatusFilter'
import type { LanguagesOutletContext } from './outlet'

export function LanguagesPage() {
  const api = useApi()
  const user = useCurrentUser()
  const confirm = useConfirm()
  const toast = useToast()
  const refreshLanguages = useRefreshLanguages()
  const navigate = useNavigate()
  const editing = useMatch('/languages/:code/edit')?.params.code
  const result = useAsync(() => api.languages.listWithCounts(), [api])
  const states = useStateMachine(LANGUAGE_STATES_PATH)
  const [filter, setFilter] = useState<StatusFilter>(ALL)
  const filterGroup = useRef<HTMLDivElement>(null)
  // The code of the row someone just changed: once the list has reloaded, focus is put somewhere that still exists.
  const changed = useRef<string | null>(null)
  const staff = canEdit(user.role)

  // The filter as of the last render, read by the focus effect without making it a trigger (a chip click never moves focus).
  const filterNow = useRef(filter)
  useEffect(() => {
    filterNow.current = filter
  }, [filter])
  const failure = result.status === 'error' ? result.error : states.status === 'error' ? states.error : null
  const listData = result.status === 'ready' ? result.data : null
  useEffect(() => {
    // A reload that failed leaves nothing to place focus for: drop the request.
    if (result.status === 'error') changed.current = null
  }, [result.status])
  useEffect(() => {
    const code = changed.current
    if (code === null || listData === null) return
    changed.current = null
    const language = listData.find((l) => l.code === code)
    if (!language || filterByStatus([language], filterNow.current).length === 0) {
      // The row left the filtered list (WCAG 2.4.3): focus its filter, not the page top.
      filterGroup.current?.focus()
    } else if (!document.activeElement || document.activeElement === document.body) {
      // Its button went away with the move: land on the row's Edit link.
      document.querySelector<HTMLElement>(`[data-language-edit="${code}"]`)?.focus()
    }
  }, [listData])

  const remove = async (language: LanguageWithCounts) => {
    const ok = await confirm({
      title: `Delete language "${language.code}" (${language.displayName})?`,
      description:
        'It has no content in production or development. It will disappear from the upload and manifest dropdowns, and new content can no longer target this code until it is re-added.',
      confirmLabel: 'Delete',
      destructive: true,
    })
    if (!ok) return
    try {
      await api.languages.remove(language.code)
      toast.show(`Language "${language.code}" deleted`)
      if (editing === language.code) await navigate('/languages')
      result.reload()
      // The header's picker drops it now, not at the next navigation (spec 007, T036).
      refreshLanguages()
    } catch (e) {
      toast.show(errorMessage(e), 'error')
    }
  }

  return (
    <>
      <PageHeader title="Languages" />
      <Card aria-labelledby="languages-title">
        <CardTitle id="languages-title">Supported languages</CardTitle>
        <CardDescription>
          This list is the source of truth: content (web upload or MCP) can only target languages listed here. Adding and
          editing languages is a human-only activity.
        </CardDescription>
        {staff ? (
          <Row>
            <Button asChild>
              <Link to="/languages/new">Add language</Link>
            </Button>
          </Row>
        ) : (
          <Muted>Contributors have read-only access to languages.</Muted>
        )}
        {result.status === 'ready' && states.status === 'ready' ? (
          result.data.length === 0 ? (
            <Muted>No languages yet.</Muted>
          ) : (
            <>
              <LanguageStatusFilter
                config={states.data}
                languages={result.data}
                value={filter}
                onChange={setFilter}
                groupRef={filterGroup}
              />
              {filterByStatus(result.data, filter).length === 0 ? (
                <Muted>No languages in this status.</Muted>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Language</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Letters</TableHead>
                      <TableHead>Phonemes</TableHead>
                      <TableHead>Words</TableHead>
                      <TableHead>Sentences</TableHead>
                      <TableHead>In production</TableHead>
                      <TableHead>In development</TableHead>
                      {staff ? (
                        <TableHead>
                          <VisuallyHidden>Actions</VisuallyHidden>
                        </TableHead>
                      ) : null}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filterByStatus(result.data, filter).map((language) => {
                      return (
                        <TableRow key={language.code}>
                          <TableCell>
                            <div>
                              {/* Spec 024 (AC1): the language's page, with its apps. */}
                              <RouterLink to={`/languages/${encodeURIComponent(language.code)}`} underline="hover">
                                {language.displayName}
                              </RouterLink>
                            </div>
                            {language.displayNameNative && language.displayNameNative !== language.displayName ? (
                              <Muted>{language.displayNameNative}</Muted>
                            ) : null}
                            <Muted>
                              <Code>{language.code}</Code> · {language.script}
                            </Muted>
                          </TableCell>
                          <TableCell>
                            <StatusChip tone={statusTone(language.status)}>{stateLabel(states.data, language.status)}</StatusChip>
                          </TableCell>
                          <TableCell>{language.counts.graphemes}</TableCell>
                          <TableCell>{language.counts.phonemes}</TableCell>
                          <TableCell>{language.counts.words}</TableCell>
                          <TableCell>{language.counts.sentences}</TableCell>
                          <TableCell>{language.gamesInProduction}</TableCell>
                          <TableCell>{language.gamesInDevelopment}</TableCell>
                          {staff ? (
                            <TableCell>
                              <LanguageRowActions
                                language={language}
                                config={states.data}
                                onChanged={() => {
                                  changed.current = language.code
                                  result.reload()
                                  // The header's picker drops a retired language and shows a reactivated one now.
                                  refreshLanguages()
                                }}
                                onDelete={(l) => void remove(l)}
                              />
                            </TableCell>
                          ) : null}
                        </TableRow>
                      )
                    })}
                  </TableBody>
                </Table>
              )}
              <Muted>
                Word counts show items in the language library; the target set is 500–1,000 words per language.
              </Muted>
            </>
          )
        ) : result.status === 'error' || states.status === 'error' ? (
          <LoadFailure
            message={errorMessage(failure)}
            onRetry={() => {
              result.reload()
              states.reload()
            }}
            retryLabel="Try again loading the languages"
          />
        ) : (
          <LoadState />
        )}
      </Card>
      {result.status === 'ready' ? (
        <Outlet context={{ languages: result.data, reload: result.reload } satisfies LanguagesOutletContext} />
      ) : null}
    </>
  )
}
