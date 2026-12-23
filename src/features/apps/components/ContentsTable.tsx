import Box from '@mui/material/Box'
import { useId, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router'

import { canEdit, useCurrentUser } from '@/features/auth'
import { errorMessage, useApi, type App, type ContentSummary, type Language } from '@/shared/api'
import { buildLaunchUrl } from '@/shared/api/launchUrl'
import { useAsync } from '@/shared/hooks/useAsync'
import { languageNameOf, useLanguageNames } from '@/shared/hooks/useLanguageNames'
import { loadPickableLanguages } from '@/shared/hooks/usePickableLanguages'
import { Badge } from '@/shared/ui/badge'
import { Button } from '@/shared/ui/button'
import { Card, CardTitle } from '@/shared/ui/card'
import { useConfirm } from '@/shared/ui/confirm-context'
import { Label } from '@/shared/ui/label'
import { ErrorText, Muted, Row, VisuallyHidden } from '@/shared/ui/layout'
import { RouterLink } from '@/shared/ui/link'
import { LoadFailure } from '@/shared/ui/load-failure'
import { LocalTime } from '@/shared/ui/local-time'
import { NativeSelect } from '@/shared/ui/native-select'
import { LoadState } from '@/shared/ui/page'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/shared/ui/table'
import { useToast } from '@/shared/ui/toast-context'

import { contentPath, draftPath, newContentPath } from '../model/appRules'
import { contentFlags, launchBlocked } from '../model/contentFlags'
import { proposedMark } from '../model/drafts'

/**
 * The filter's options: the pickable languages, plus the filtered code when it is not among them (a retired language, or one
 * the CMS doesn't know: research R7), shown by its name when it has one.
 */
function languageOptions(
  languages: readonly Language[],
  selected: string,
  names: ReadonlyMap<string, string> | null,
): { code: string; label: string }[] {
  const options = languages.map((l) => ({ code: l.code, label: `${l.displayName} (${l.code})` }))
  if (selected && !languages.some((l) => l.code === selected)) {
    const name = names?.get(selected)
    options.push({ code: selected, label: name ? `${name} (${selected})` : selected })
  }
  return options
}


/**
 * An app's contents (spec 008, US4 scenarios 1–6, 12): a language filter kept in `?lang=`, the server's flags as badges
 * (spec 013, US6 scenario 1), Edit (View for contributors), Launch (disabled, with the reason, when the app would get
 * nothing: US6 scenario 5), and Delete with confirmation.
 */
/** A content's page; a proposed document's is its draft's (Git Issue 120), as it has no live version to show. */
function pageOf(appId: string, content: ContentSummary): string {
  const [draft] = content.drafts
  return content.proposed && draft ? draftPath(appId, content.id, draft.schemaRevision) : contentPath(appId, content.id)
}

export function ContentsTable({ app }: { readonly app: App }) {
  const api = useApi()
  const user = useCurrentUser()
  const confirm = useConfirm()
  const toast = useToast()
  const id = useId()
  const editor = canEdit(user.role)
  const [params, setParams] = useSearchParams()
  const lang = params.get('lang') ?? ''
  const languages = useAsync(() => loadPickableLanguages(api), [api])
  const names = useLanguageNames()
  // Git Issue 120: the documents an AI client proposed too, which wait for an editor to accept their draft.
  const contents = useAsync(() => api.appContents.list(app.id, lang || undefined, { proposed: true }), [api, app.id, lang])
  const [error, setError] = useState<string | null>(null)
  const [deleting, setDeleting] = useState<string | null>(null)
  const inFlight = useRef(false)
  const known = languages.status === 'ready' ? languages.data : []
  const knownNames = names.status === 'ready' ? names.data : null
  const languageName = (code: string) => languageNameOf(knownNames, code)

  const filter = (code: string) => {
    setParams(
      (current) => {
        const next = new URLSearchParams(current)
        if (code) next.set('lang', code)
        else next.delete('lang')
        return next
      },
      { replace: true },
    )
  }

  /** Opens the app with this content in a new tab, with no reference back to the CMS (US5, FR-010). */
  const launch = (content: ContentSummary) => {
    window.open(buildLaunchUrl(app.url, content.publicUrl), '_blank', 'noopener,noreferrer')
  }

  const remove = async (content: ContentSummary) => {
    if (inFlight.current) return
    const ok = await confirm({
      title: `Delete content "${content.name}"?`,
      description: 'Its document is deleted with it. This cannot be undone.',
      confirmLabel: 'Delete',
      destructive: true,
    })
    if (!ok || inFlight.current) return
    inFlight.current = true
    setDeleting(content.id)
    setError(null)
    try {
      await api.appContents.remove(app.id, content.id)
      contents.setData((list) => list.filter((c) => c.id !== content.id))
      toast.show(`Content "${content.name}" deleted`)
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      inFlight.current = false
      setDeleting(null)
    }
  }

  return (
    <Card aria-labelledby={`${id}-title`}>
      <CardTitle id={`${id}-title`}>Contents</CardTitle>
      <Row gap={1.5}>
        <Box sx={{ minWidth: 220 }}>
          <Label htmlFor={`${id}-lang`}>Filter by language</Label>
          <NativeSelect id={`${id}-lang`} value={lang} onChange={(e) => filter(e.target.value)}>
            <option value="">All languages</option>
            {languageOptions(known, lang, knownNames).map((o) => (
              <option key={o.code} value={o.code}>
                {o.label}
              </option>
            ))}
          </NativeSelect>
        </Box>
        {editor ? (
          <Box sx={{ alignSelf: 'flex-end' }}>
            <Button asChild>
              <Link to={newContentPath(app.id, lang)}>New content</Link>
            </Button>
          </Box>
        ) : null}
      </Row>
      {editor ? null : <Muted>Contributors have read-only access to contents.</Muted>}
      {error ? <ErrorText>{error}</ErrorText> : null}
      {contents.status === 'ready' ? (
        contents.data.length === 0 ? (
          <Muted>{lang ? `No contents in ${languageName(lang)}.` : 'No contents yet.'}</Muted>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Language</TableHead>
                <TableHead>Schema version</TableHead>
                <TableHead>Updated</TableHead>
                <TableHead>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {contents.data.map((content) => (
                <TableRow key={content.id}>
                  <TableCell>
                    <RouterLink to={pageOf(app.id, content)} underline="hover">
                      {content.name}
                    </RouterLink>
                  </TableCell>
                  <TableCell>{languageName(content.langCode)}</TableCell>
                  <TableCell>
                    <Row gap={0.5}>
                      {content.schemaVersion}
                      {(content.proposed ? [] : contentFlags(content)).map((flag) => (
                        <Badge key={flag.key} variant={flag.tone}>
                          {flag.label}
                        </Badge>
                      ))}
                      {/* Git Issue 120: a proposed document's draft waits for an editor (an AI client's, or a person's language version, Git Issue 55); the app is not served it. */}
                      {content.proposed ? (
                        <Badge variant="warning">{proposedMark(content.drafts[0]?.source ?? null)}</Badge>
                      ) : content.drafts.length ? (
                        <Badge variant="warning">Draft waiting for review</Badge>
                      ) : null}
                    </Row>
                  </TableCell>
                  <TableCell>
                    <LocalTime value={content.updatedAt} />
                  </TableCell>
                  <TableCell>
                    <Row gap={0.5}>
                      <Button asChild variant="outline" size="sm">
                        <Link to={pageOf(app.id, content)} aria-label={`${editor ? 'Edit' : 'View'} ${content.name}`}>
                          {editor ? 'Edit' : 'View'}
                        </Link>
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        aria-label={`Launch ${content.name}`}
                        aria-disabled={launchBlocked(content.publicStatus) ? true : undefined}
                        aria-describedby={launchBlocked(content.publicStatus) ? `${id}-${content.id}-launch` : undefined}
                        onClick={launchBlocked(content.publicStatus) ? undefined : () => launch(content)}
                      >
                        Launch
                      </Button>
                      {launchBlocked(content.publicStatus) ? <VisuallyHidden id={`${id}-${content.id}-launch`}>{launchBlocked(content.publicStatus)}</VisuallyHidden> : null}
                      {editor ? (
                        <Button
                          variant="destructive"
                          size="sm"
                          aria-label={`Delete ${content.name}`}
                          aria-disabled={deleting !== null || undefined}
                          onClick={() => void remove(content)}
                        >
                          {deleting === content.id ? 'Deleting…' : 'Delete'}
                        </Button>
                      ) : null}
                    </Row>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )
      ) : contents.status === 'error' ? (
        <LoadFailure
          message={`Couldn't load the contents: ${errorMessage(contents.error)}`}
          onRetry={contents.reload}
          retryLabel="Try again to load the contents"
        />
      ) : (
        <LoadState />
      )}
    </Card>
  )
}
