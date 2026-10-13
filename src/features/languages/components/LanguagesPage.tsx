import { Link, Outlet, useMatch, useNavigate } from 'react-router'

import { canEdit, useCurrentUser } from '@/features/auth'
import { useRefreshLanguages } from '@/features/current-language'
import { errorMessage, useApi, type LanguageWithCounts } from '@/shared/api'
import { useAsync } from '@/shared/hooks/useAsync'
import { Button } from '@/shared/ui/button'
import { Card, CardDescription, CardTitle } from '@/shared/ui/card'
import { Code, Muted, Row, VisuallyHidden } from '@/shared/ui/layout'
import { useConfirm } from '@/shared/ui/confirm-context'
import { LoadState, PageHeader } from '@/shared/ui/page'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/shared/ui/table'
import { useToast } from '@/shared/ui/toast-context'

import { deleteBlockReason } from '../model/languageRules'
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
  const staff = canEdit(user.role)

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
        {result.status === 'ready' ? (
          result.data.length === 0 ? (
            <Muted>No languages yet.</Muted>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Lang code</TableHead>
                  <TableHead>Display name</TableHead>
                  <TableHead>Native name</TableHead>
                  <TableHead>Description</TableHead>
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
                {result.data.map((language) => {
                  const blocked = deleteBlockReason(language)
                  return (
                    <TableRow key={language.code}>
                      <TableCell>
                        <Code>{language.code}</Code>
                      </TableCell>
                      <TableCell>{language.displayName}</TableCell>
                      <TableCell>{language.displayNameNative}</TableCell>
                      <TableCell>
                        <Muted>{language.description}</Muted>
                      </TableCell>
                      <TableCell>{language.gamesInProduction}</TableCell>
                      <TableCell>{language.gamesInDevelopment}</TableCell>
                      {staff ? (
                        <TableCell>
                          <Row>
                            <Button asChild variant="outline" size="sm">
                              <Link
                                to={`/languages/${encodeURIComponent(language.code)}/edit`}
                                aria-label={`Edit ${language.code}`}
                              >
                                Edit
                              </Link>
                            </Button>
                            <Button
                              variant="destructive"
                              size="sm"
                              disabled={blocked !== null}
                              title={blocked ?? 'Delete this language (it has no content)'}
                              aria-label={`Delete ${language.code}`}
                              onClick={() => void remove(language)}
                            >
                              Delete
                            </Button>
                          </Row>
                        </TableCell>
                      ) : null}
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          )
        ) : (
          <LoadState error={result.status === 'error' ? errorMessage(result.error) : undefined} />
        )}
      </Card>
      {result.status === 'ready' ? (
        <Outlet context={{ languages: result.data, reload: result.reload } satisfies LanguagesOutletContext} />
      ) : null}
    </>
  )
}
