import { Link, Outlet, useMatch, useNavigate } from 'react-router'

import { canEdit, useCurrentUser } from '@/features/auth'
import { errorMessage, useApi, type LanguageWithCounts } from '@/shared/api'
import { useAsync } from '@/shared/hooks/useAsync'
import { Button } from '@/shared/ui/button'
import { Card, CardDescription, CardTitle } from '@/shared/ui/card'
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
          <Button asChild className="self-start justify-self-start">
            <Link to="/languages/new">Add language</Link>
          </Button>
        ) : (
          <p className="text-muted-foreground text-sm">Contributors have read-only access to languages.</p>
        )}
        {result.status === 'ready' ? (
          result.data.length === 0 ? (
            <p className="text-muted-foreground text-sm">No languages yet.</p>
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
                      <span className="sr-only">Actions</span>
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
                        <code className="bg-muted rounded px-1.5 text-xs">{language.code}</code>
                      </TableCell>
                      <TableCell>{language.displayName}</TableCell>
                      <TableCell>{language.displayNameNative}</TableCell>
                      <TableCell className="text-muted-foreground">{language.description}</TableCell>
                      <TableCell>{language.gamesInProduction}</TableCell>
                      <TableCell>{language.gamesInDevelopment}</TableCell>
                      {staff ? (
                        <TableCell className="whitespace-nowrap">
                          <div className="flex gap-2">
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
                          </div>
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
