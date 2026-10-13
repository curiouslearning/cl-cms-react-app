import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'
import { lazy, Suspense, useId, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'

import { canEdit, useCurrentUser } from '@/features/auth'
import {
  ApiError,
  errorMessage,
  useApi,
  type App,
  type AppContent,
  type Language,
  type ValidationIssue,
} from '@/shared/api'
import { useAsync } from '@/shared/hooks/useAsync'
import { Button } from '@/shared/ui/button'
import { Card, CardTitle } from '@/shared/ui/card'
import { useConfirm } from '@/shared/ui/confirm-context'
import { Input } from '@/shared/ui/input'
import { Label } from '@/shared/ui/label'
import { ErrorText, Field, FieldGrid, Muted, Row } from '@/shared/ui/layout'
import { RouterLink } from '@/shared/ui/link'
import { LoadFailure } from '@/shared/ui/load-failure'
import { NativeSelect } from '@/shared/ui/native-select'
import { LoadState, PageHeader } from '@/shared/ui/page'
import { useToast } from '@/shared/ui/toast-context'

import { appPath, isMissing } from '../model/appRules'
import type { DocumentEditorHandle, ProblemSnapshot } from '../editor'
import { contentNameProblem } from '../model/contentRules'
import { AppNotFound } from './AppFormPage'
import { ValidationIssues } from './ValidationIssues'

// The editor (react-jsonschema-form, Ajv) is its own chunk, loaded with this page only (research R14). A failed
// download reaches the section's error boundary, which offers a retry.
const DocumentEditor = lazy(() => import('../editor').then((m) => ({ default: m.DocumentEditor })))

/** The API's request body limit (cl-cms-express-api: 413 above it). */
const TOO_LARGE = '5 MB'

/** A refusal of the document: the message and its problems (browser check or a 422). */
interface DocumentProblems {
  readonly message: string
  readonly issues: readonly ValidationIssue[]
}

interface ContentFormProps {
  readonly app: App
  /** `null` on `/apps/:id/contents/new`. */
  readonly content: AppContent | null
  readonly languages: readonly Language[]
  /** The language preselected for a new content (`?lang=`). */
  readonly initialLang: string
  readonly editable: boolean
}

/**
 * A content's name, language and document (spec 008, US4 scenarios 7–14): create, save and delete for editors,
 * read-only for contributors. The document is checked against the app's schema in the browser before it is sent;
 * problems (the browser's or the server's 422) are listed and shown on the Form tab's fields.
 */
function ContentForm({ app, content: loaded, languages, initialLang, editable }: ContentFormProps) {
  const api = useApi()
  const confirm = useConfirm()
  const toast = useToast()
  const navigate = useNavigate()
  const id = useId()
  const editor = useRef<DocumentEditorHandle>(null)
  const [content, setContent] = useState(loaded)
  const [name, setName] = useState(loaded?.name ?? '')
  const [langCode, setLangCode] = useState(loaded?.langCode ?? initialLang)
  const [nameError, setNameError] = useState<string | null>(null)
  const [langError, setLangError] = useState<string | null>(null)
  const [problems, setProblems] = useState<DocumentProblems | null>(null)
  const [snapshot, setSnapshot] = useState<ProblemSnapshot | null>(null)
  const [unchecked, setUnchecked] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState<'saving' | 'deleting' | null>(null)
  const inFlight = useRef(false)
  const options = languages.map((l) => ({ code: l.code, label: `${l.displayName} (${l.code})` }))
  // A content of a language the CMS no longer has (or an unknown `?lang=`) keeps its code as an option.
  if (langCode && !languages.some((l) => l.code === langCode)) options.push({ code: langCode, label: langCode })

  // Every save re-validates against the app's current schema (contract §2), even a rename: say why an outdated
  // content's problems block it.
  const outdatedNote =
    content && content.schemaVersion !== app.schemaVersion
      ? ` This content was last validated against schema ${content.schemaVersion}; the app is now on ${app.schemaVersion}, and every save (even a rename) must match it.`
      : ''

  const save = async (event: FormEvent) => {
    event.preventDefault()
    if (inFlight.current) return
    const nameProblem = contentNameProblem(name)
    const langProblem = langCode ? null : 'Choose a language.'
    const checked = editor.current?.check() ?? null
    setNameError(nameProblem)
    setLangError(langProblem)
    setProblems(null)
    setError(null)
    setUnchecked(null)
    if (nameProblem || langProblem || checked === null || checked.kind === 'invalid-json') return
    if (checked.issues.length) {
      const n = checked.issues.length
      setProblems({
        message: `The document has ${String(n)} problem${n === 1 ? '' : 's'}. Nothing was sent.${outdatedNote}`,
        issues: checked.issues,
      })
      setSnapshot({ issues: checked.issues, document: checked.document })
      return
    }
    setSnapshot(null)
    setUnchecked(checked.unchecked)
    inFlight.current = true
    setBusy('saving')
    try {
      const input = { name: name.trim(), langCode, data: checked.document }
      if (content) {
        // All three fields: every save re-validates the document and stamps the app's schema version (research R11).
        setContent(await api.appContents.update(app.id, content.id, input))
        toast.show('Content saved')
      } else {
        const created = await api.appContents.create(app.id, input)
        toast.show(`Content "${created.name}" created`)
        await navigate(appPath(app.id))
      }
    } catch (e) {
      if (e instanceof ApiError && e.status === 422) {
        setProblems({ message: `${e.message}${outdatedNote}`, issues: e.issues })
        setSnapshot({ issues: e.issues, document: checked.document })
      } else if (e instanceof ApiError && e.status === 413) {
        setError(`The document is too large to save: the server accepts at most ${TOO_LARGE}.`)
      } else setError(errorMessage(e))
    } finally {
      inFlight.current = false
      setBusy(null)
    }
  }

  const remove = async () => {
    if (!content || inFlight.current) return
    const ok = await confirm({
      title: `Delete content "${content.name}"?`,
      description: 'Its document is deleted with it. This cannot be undone.',
      confirmLabel: 'Delete',
      destructive: true,
    })
    if (!ok || inFlight.current) return
    inFlight.current = true
    setBusy('deleting')
    setError(null)
    try {
      await api.appContents.remove(app.id, content.id)
      toast.show(`Content "${content.name}" deleted`)
      await navigate(appPath(app.id))
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      inFlight.current = false
      setBusy(null)
    }
  }

  return (
    <Card aria-labelledby={`${id}-title`}>
      <Row>
        <CardTitle id={`${id}-title`}>{content ? `Content "${content.name}"` : 'New content'}</CardTitle>
        <Box sx={{ ml: 'auto' }}>
          <Row>
            {content && editable ? (
              <Button variant="destructive" size="sm" aria-disabled={busy !== null || undefined} onClick={() => void remove()}>
                Delete
              </Button>
            ) : null}
            <Button asChild variant="outline" size="sm">
              <Link to={appPath(app.id)}>Back to the app</Link>
            </Button>
          </Row>
        </Box>
      </Row>
      <Muted>
        App: {app.name} · schema {app.schemaVersion}
        {content ? ` · this content was last validated against schema ${content.schemaVersion}` : ''}
      </Muted>
      {editable ? null : <Muted>Contributors have read-only access to contents.</Muted>}
      <Stack component="form" noValidate onSubmit={(e) => void save(e)} sx={{ gap: 1.5 }}>
        <FieldGrid>
          <Field>
            <Label htmlFor={`${id}-name`}>Name</Label>
            <Input
              id={`${id}-name`}
              value={name}
              disabled={!editable}
              onChange={(e) => setName(e.target.value)}
              aria-invalid={nameError ? true : undefined}
              aria-describedby={nameError ? `${id}-name-error` : undefined}
              autoComplete="off"
            />
            {nameError ? <ErrorText id={`${id}-name-error`}>{nameError}</ErrorText> : null}
          </Field>
          <Field>
            <Label htmlFor={`${id}-lang`}>Content language</Label>
            <NativeSelect
              id={`${id}-lang`}
              value={langCode}
              disabled={!editable}
              onChange={(e) => setLangCode(e.target.value)}
              aria-invalid={langError ? true : undefined}
              aria-describedby={langError ? `${id}-lang-error` : undefined}
            >
              <option value="">Choose a language</option>
              {options.map((o) => (
                <option key={o.code} value={o.code}>
                  {o.label}
                </option>
              ))}
            </NativeSelect>
            {langError ? <ErrorText id={`${id}-lang-error`}>{langError}</ErrorText> : null}
          </Field>
        </FieldGrid>
        <Suspense fallback={<LoadState />}>
          <DocumentEditor
            key={`${app.id}@${app.schemaVersion}`}
            ref={editor}
            schema={app.schema}
            langCode={langCode}
            initialDocument={content ? content.data : undefined}
            readOnly={!editable}
            problems={snapshot}
            onReplaced={() => setSnapshot(null)}
          />
        </Suspense>
        {problems ? <ValidationIssues message={problems.message} issues={problems.issues} /> : null}
        {unchecked ? <Muted>{unchecked} The server checked the document.</Muted> : null}
        {error ? <ErrorText>{error}</ErrorText> : null}
        {editable ? (
          <Row>
            <Button type="submit" aria-disabled={busy !== null || undefined}>
              {content ? 'Save' : 'Create content'}
            </Button>
            {busy ? <Muted>{busy === 'saving' ? 'Saving…' : 'Deleting…'}</Muted> : null}
          </Row>
        ) : null}
      </Stack>
    </Card>
  )
}

/** "Not found" for a content address that doesn't exist (US4 scenario 14). */
function ContentNotFound({ app, contentId }: { readonly app: App; readonly contentId: string }) {
  return (
    <Card aria-labelledby="content-missing">
      <CardTitle id="content-missing">Content not found</CardTitle>
      <Muted>
        {app.name} has no content with the id "{contentId}".
      </Muted>
      <RouterLink to={appPath(app.id)}>Back to {app.name}</RouterLink>
    </Card>
  )
}

/** Loads the app, the CMS's languages and (on edit) the content. */
function LoadedContent({ appId, contentId }: { readonly appId: string; readonly contentId: string | null }) {
  const api = useApi()
  const user = useCurrentUser()
  const [params] = useSearchParams()
  const app = useAsync(() => api.apps.get(appId), [api, appId])
  const languages = useAsync(() => api.languages.list(), [api])
  const content = useAsync(
    () => (contentId === null ? Promise.resolve(null) : api.appContents.get(appId, contentId)),
    [api, appId, contentId],
  )

  if (app.status === 'error' && isMissing(app.error)) return <AppNotFound id={appId} />
  const failed = [app, languages, content].find((r) => r.status === 'error')
  if (failed?.status === 'error') {
    if (app.status === 'ready' && contentId !== null && content.status === 'error' && isMissing(content.error)) {
      return <ContentNotFound app={app.data} contentId={contentId} />
    }
    const retry = () => [app, languages, content].forEach((r) => r.reload())
    return <LoadFailure message={`Couldn't load the content: ${errorMessage(failed.error)}`} onRetry={retry} />
  }
  if (app.status !== 'ready' || languages.status !== 'ready' || content.status !== 'ready') return <LoadState />
  return (
    <ContentForm
      app={app.data}
      content={content.data}
      languages={languages.data}
      initialLang={params.get('lang') ?? ''}
      editable={canEdit(user.role)}
    />
  )
}

/** `/apps/:id/contents/new` (editors) and `/apps/:id/contents/:contentId` (spec 008, US4). */
export function ContentFormPage() {
  const { id = '', contentId } = useParams()
  return (
    <>
      <PageHeader title="Apps" />
      <LoadedContent key={`${id}/${contentId ?? ''}`} appId={id} contentId={contentId ?? null} />
    </>
  )
}
