import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { lazy, Suspense, useCallback, useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router'

import { canEdit, useCurrentUser } from '@/features/auth'
import {
  ApiError,
  errorMessage,
  useApi,
  type App,
  type AppContent,
  type ContentPatch,
  type JsonObject,
  type Language,
  type MatchedReference,
  type PreparedContentVersion,
  type SchemaVersionSummary,
  type ValidationIssue,
} from '@/shared/api'
import { contentVersionFailureOf } from '@/shared/api/schemaErrors'
import { useAsync } from '@/shared/hooks/useAsync'
import { languageNameOf, useLanguageNames } from '@/shared/hooks/useLanguageNames'
import { loadPickableLanguages } from '@/shared/hooks/usePickableLanguages'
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
import { SectionCard } from '@/shared/ui/section-card'
import { useToast } from '@/shared/ui/toast-context'

import { appPath, contentPath, draftPath, isMissing } from '../model/appRules'
import { ContentVersionHistory } from '../versions/ContentVersionHistory'
import { ContentVersionStatus } from '../versions/ContentVersionStatus'
import { ContentVersionSwitcher } from '../versions/ContentVersionSwitcher'
import { DraftReview } from '../versions/DraftReview'
import { LanguageVersionPanel, Pairings } from '../versions/LanguageVersionPanel'
import type { DocumentEditorHandle, ProblemSnapshot } from '../editor'
import { contentNameProblem } from '../model/contentRules'
import { AppNotFound } from './AppFormPage'
import { ValidationIssues } from './ValidationIssues'

// The editor (react-jsonschema-form, Ajv) is its own chunk, loaded with this page only (research R14). A failed
// download reaches the section's error boundary, which offers a retry.
const DocumentEditor = lazy(() => import('../editor').then((m) => ({ default: m.DocumentEditor })))

/** The API's request body limit (cl-cms-express-api: 413 above it). */
const TOO_LARGE = '5 MB'

/** JSON with object keys sorted, to tell an edited document from the loaded one (the form may reorder keys). */
function canonicalJson(value: unknown): string {
  const sort = (v: unknown): unknown =>
    Array.isArray(v)
      ? v.map(sort)
      : typeof v === 'object' && v !== null
        ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, sort(Reflect.get(v, k))]))
        : v
  return JSON.stringify(sort(value))
}

/** A refusal of the document: the message and its problems (browser check or a 422). */
interface DocumentProblems {
  readonly message: string
  readonly issues: readonly ValidationIssue[]
}

interface ContentFormProps {
  readonly app: App
  /** `null` on `/apps/:id/contents/new`. */
  readonly content: AppContent | null
  /** The app's schema versions (the switcher's choices; empty for a legacy app). */
  readonly schemaVersions: readonly SchemaVersionSummary[]
  /** The revision the form edits (the shown version's, else the active one); `null` for a legacy app. */
  readonly targetRevision: number | null
  /** That revision's authoring schema (`app.schema` for the active one). */
  readonly schema: JsonObject
  readonly languages: readonly Language[]
  /** Every language's name, retired ones too, for a record's own language that is not offered. */
  readonly languageNames: ReadonlyMap<string, string>
  /** The language preselected for a new content (`?lang=`). */
  readonly initialLang: string
  readonly editable: boolean
  /** A copy prepared for another schema version (US9 scenarios 2–3): the form edits it until saved or discarded. */
  readonly prepared: PreparedContentVersion | null
  readonly onCreateVersion: (revision: number, fromVersionId?: string) => void
  /** Ends the prepared state; `saved` reloads the page's data. */
  readonly onDiscardPrepared: (saved: boolean) => void
  /** Git Issue 120: after a draft is accepted (its revision) or discarded, shows the live version again. */
  readonly onDraftReviewed: (schemaRevision?: number) => void
  /** "Reload" after a draft's review was refused with a 409 (second review of Git Issue 120). */
  readonly onDraftReload: () => void
  /** After a draft's accept or discard (review): the banner is gone, so the content's title takes the focus. */
  readonly focusTitle: boolean
  /** Called once the title took the focus on a content that no longer shows the draft. */
  readonly onTitleFocused: () => void
}

/** What a content-version refusal means for the editor (spec 013, US9 scenario 6). */
function versionFailureText(error: unknown): string | null {
  const failure = contentVersionFailureOf(error)
  switch (failure?.kind) {
    case 'schema-revision-unknown':
      // `null`: the app was created without a schema (contract v5.1 §8.2).
      return failure.schemaRevision === null
        ? 'This app has no schema yet: an admin has to build or import its first version before contents can be saved.'
        : `The app has no schema revision ${String(failure.schemaRevision)} any more. Reload the page to see its versions.`
    case 'content-version-unknown':
      return 'The version this copy was based on is not a version of this content. Reload the page to see its versions.'
    case 'content-version-missing':
      return `The content has no version for revision ${String(failure.schemaRevision ?? '')} yet: create one first.`
    case undefined:
      return null
    default: {
      const unknown: never = failure
      return unknown
    }
  }
}

/**
 * A content's name, language and document (spec 008, US4 scenarios 7–14): create, save and delete for editors,
 * read-only for contributors. The document is checked against the app's schema in the browser before it is sent;
 * problems (the browser's or the server's 422) are listed and shown on the Form tab's fields.
 */
/** Names are a nicety for a record's own retired language: until they load (or if they cannot), the code stands in. */
const NO_NAMES: ReadonlyMap<string, string> = new Map()

function ContentForm({
  app,
  content: loaded,
  schemaVersions,
  targetRevision,
  schema,
  languages,
  languageNames,
  initialLang,
  editable: canWrite,
  prepared,
  onCreateVersion,
  onDiscardPrepared,
  onDraftReviewed,
  onDraftReload,
  focusTitle,
  onTitleFocused,
}: ContentFormProps) {
  const api = useApi()
  const confirm = useConfirm()
  const toast = useToast()
  const navigate = useNavigate()
  const id = useId()
  const editor = useRef<DocumentEditorHandle>(null)
  const [content, setContent] = useState(loaded)
  const title = useRef<HTMLHeadingElement>(null)
  const stillDraft = loaded?.version?.draftStatus === 'pending'
  useEffect(() => {
    if (!focusTitle) return
    title.current?.focus()
    // The page may render the reviewed draft once more before the live version loads: keep the request until then.
    if (!stillDraft) onTitleFocused()
  }, [focusTitle, stillDraft, onTitleFocused])
  // Git Issue 120: a draft is read only; an editor accepts or discards it, never saves over it.
  const showsDraft = content?.version?.draftStatus === 'pending'
  const editable = canWrite && !showsDraft
  const [name, setName] = useState(loaded?.name ?? '')
  const [langCode, setLangCode] = useState(loaded?.langCode ?? initialLang)
  const [nameError, setNameError] = useState<string | null>(null)
  const [langError, setLangError] = useState<string | null>(null)
  const [problems, setProblems] = useState<DocumentProblems | null>(null)
  // A prepared copy arrives with the server's issues for its target, shown on the fields at once.
  const [snapshot, setSnapshot] = useState<ProblemSnapshot | null>(prepared && prepared.issues.length ? { issues: prepared.issues, document: prepared.data } : null)
  const [unchecked, setUnchecked] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState<'saving' | 'deleting' | null>(null)
  const inFlight = useRef(false)
  const options = languages.map((l) => ({ code: l.code, label: `${l.displayName} (${l.code})` }))
  // A content of a language the CMS no longer has (or an unknown `?lang=`) keeps its code as an option.
  if (langCode && !languages.some((l) => l.code === langCode)) {
    options.push({ code: langCode, label: languageNames.has(langCode) ? `${languageNameOf(languageNames, langCode)} (${langCode})` : langCode })
  }

  const target = schemaVersions.find((v) => v.revision === targetRevision) ?? null
  const targetName = target ? `${target.schemaVersion} (revision ${String(target.revision)}${target.active ? ', active' : ''})` : app.schemaVersion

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
        message: `The document has ${String(n)} problem${n === 1 ? '' : 's'} for schema ${targetName}. Nothing was sent.`,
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
      const revision = targetRevision === null ? {} : { schemaRevision: targetRevision }
      if (content && prepared) {
        // US9 scenario 3: the copy becomes a new version for its target, based on its source.
        await api.appContents.update(app.id, content.id, {
          ...(name.trim() === content.name ? {} : { name: name.trim() }),
          data: checked.document,
          schemaRevision: prepared.schemaRevision,
          ...(prepared.basedOnVersionId === null ? {} : { basedOnVersionId: prepared.basedOnVersionId }),
        })
        toast.show(`Version for ${prepared.schemaVersion} saved`)
        onDiscardPrepared(true)
        await navigate(contentPath(app.id, content.id, prepared.schemaRevision))
      } else if (content) {
        // A new document is a new version for the target revision, based on the shown one; a rename sends no document
        // and creates no version (contract v5 §8.3, US9 scenario 4).
        const languageChanged = langCode !== content.langCode
        const renamed = name.trim() !== content.name
        // Saving with nothing changed writes the document again (a new version); only a rename leaves it out.
        const documentChanged = canonicalJson(checked.document) !== canonicalJson(content.data) || (!renamed && !languageChanged)
        const patch: ContentPatch = {
          ...(renamed ? { name: name.trim() } : {}),
          ...(languageChanged ? { langCode } : {}),
          ...(documentChanged ? { data: checked.document } : {}),
          ...(documentChanged || languageChanged ? revision : {}),
          ...(documentChanged && content.version ? { basedOnVersionId: content.version.id } : {}),
        }
        setContent(await api.appContents.update(app.id, content.id, patch))
        toast.show('Content saved')
      } else {
        const created = await api.appContents.create(app.id, { name: name.trim(), langCode, data: checked.document, ...revision })
        toast.show(`Content "${created.name}" created`)
        await navigate(appPath(app.id))
      }
    } catch (e) {
      // The content-version refusals first: some are 422s, which otherwise list the document's problems (US9 scenario 6).
      const versionText = versionFailureText(e)
      if (versionText) {
        setError(versionText)
      } else if (e instanceof ApiError && e.status === 422) {
        setProblems({ message: e.message, issues: e.issues })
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
        <CardTitle id={`${id}-title`} ref={title} tabIndex={-1}>
          {content ? `Content "${content.name}"` : 'New content'}
        </CardTitle>
        <Box sx={{ ml: 'auto' }}>
          <Row>
            {content && canWrite ? (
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
        App: {app.name} · the form is schema {targetName}
      </Muted>
      {content && !prepared ? (
        <DraftReview
          app={app}
          content={content}
          editable={canWrite}
          onView={(revision) => void navigate(draftPath(app.id, content.id, revision))}
          onBack={() => void navigate(contentPath(app.id, content.id))}
          onReviewed={onDraftReviewed}
          onReload={onDraftReload}
        />
      ) : null}
      {content && targetRevision !== null && !prepared && !showsDraft ? (
        <ContentVersionSwitcher
          content={content}
          schemaVersions={schemaVersions}
          shownRevision={content.version?.schemaRevision ?? null}
          canCreate={editable}
          onSwitch={(to) => {
            if (to.kind === 'open') void navigate(contentPath(app.id, content.id, to.revision))
            else onCreateVersion(to.revision)
          }}
        />
      ) : null}
      {content && !prepared ? (
        <ContentVersionStatus
          app={app}
          content={content}
          schemaVersions={schemaVersions}
          editable={editable}
          onOpen={(revision) => void navigate(contentPath(app.id, content.id, revision))}
          onCreate={(revision) => onCreateVersion(revision)}
          onResolved={() => {
            toast.show('References re-resolved')
            onDiscardPrepared(true)
          }}
        />
      ) : null}
      {prepared ? (
        <Box role="note" sx={{ border: 1, borderColor: 'primary.main', borderRadius: 1, px: 2, py: 1.5 }}>
          <Typography variant="body2" sx={{ fontWeight: 600 }}>
            New version for {prepared.schemaVersion} (revision {prepared.schemaRevision}): not saved yet.
          </Typography>
          <Typography variant="body2">
            {prepared.ok
              ? `The copy is valid for ${prepared.schemaVersion} and can be saved as is.`
              : `The copy has ${String(prepared.issues.length)} problem${prepared.issues.length === 1 ? '' : 's'} for ${prepared.schemaVersion}: fix them, then save.`}
          </Typography>
          <Row>
            <Button variant="outline" size="sm" onClick={() => onDiscardPrepared(false)}>
              Discard the copy
            </Button>
          </Row>
        </Box>
      ) : null}
      {canWrite ? null : <Muted>Contributors have read-only access to contents.</Muted>}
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
            key={`${app.id}@${String(targetRevision)}`}
            ref={editor}
            schema={schema}
            langCode={langCode}
            initialDocument={prepared ? prepared.data : content ? content.data : undefined}
            readOnly={!editable}
            problems={snapshot}
            onReplaced={() => setSnapshot(null)}
          />
        </Suspense>
        {problems ? <ValidationIssues message={problems.message} issues={problems.issues} /> : null}
        {prepared && prepared.issues.length && !problems ? (
          <ValidationIssues message={`The copy’s problems for ${prepared.schemaVersion}.`} issues={prepared.issues} />
        ) : null}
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
      {content && !prepared ? <ContentVersionHistory app={app} content={content} editable={canWrite} onCreateFrom={(version) => onCreateVersion(version.schemaRevision, version.id)} /> : null}
    </Card>
  )
}

/** "Not found" for a content address that doesn't exist (US4 scenario 14), or a draft no longer pending (Git Issue 120). */
function ContentNotFound({ app, contentId, revision, draft }: { readonly app: App; readonly contentId: string; readonly revision: number | undefined; readonly draft: boolean }) {
  return (
    <Card aria-labelledby="content-missing">
      <CardTitle id="content-missing">Content not found</CardTitle>
      <Muted>
        {draft
          ? `The content "${contentId}" has no draft waiting for review${revision === undefined ? '' : ` for revision ${String(revision)}`}.`
          : revision === undefined
            ? `${app.name} has no content with the id "${contentId}".`
            : `The content "${contentId}" has no version for revision ${String(revision)}.`}
      </Muted>
      <RouterLink to={appPath(app.id)}>Back to {app.name}</RouterLink>
    </Card>
  )
}

/** Reads `?schemaRevision=N` (the live version to show, research R19). */
function revisionParam(value: string | null): number | undefined {
  return value !== null && /^[1-9]\d*$/.test(value) ? Number(value) : undefined
}

interface Loaded {
  readonly app: App
  readonly content: AppContent | null
  readonly schemaVersions: readonly SchemaVersionSummary[]
  readonly targetRevision: number | null
  readonly schema: JsonObject
}

/**
 * Loads the app, the content (the live version for `?schemaRevision=`, else the default one), the app's schema versions
 * and the authoring schema of the revision the form edits (spec 013, research R19; US5 scenario 9).
 */
async function load(api: ReturnType<typeof useApi>, appId: string, contentId: string | null, wanted: number | undefined, draft: boolean): Promise<Loaded> {
  const [app, schemaVersions] = await Promise.all([api.apps.get(appId), api.schemas.versions(appId)])
  const options = { ...(wanted === undefined ? {} : { schemaRevision: wanted }), ...(draft ? { draft: true } : {}) }
  const content = contentId === null ? null : await api.appContents.get(appId, contentId, Object.keys(options).length ? options : undefined)
  const targetRevision = content?.version?.schemaRevision ?? app.schemaRevision
  const schema = targetRevision === null || targetRevision === app.schemaRevision ? app.schema : (await api.schemas.version(appId, targetRevision)).compiled
  return { app, content, schemaVersions, targetRevision, schema }
}

/** Loads the app, the CMS's languages and (on edit) the content. */
/** What the page carries to a language version's draft (Git Issue 55): the draft and the pairings it was made from. */
interface CreatedPairings {
  readonly draftId: string
  readonly matched: readonly MatchedReference[]
}

/** The pairings carried to the draft shown, if they are for it. */
function pairingsOf(state: unknown, draftId: string | undefined): readonly MatchedReference[] | undefined {
  if (draftId === undefined || typeof state !== 'object' || state === null || !('pairings' in state)) return undefined
  const pairings = (state as { readonly pairings: CreatedPairings }).pairings
  return pairings.draftId === draftId ? pairings.matched : undefined
}

function LoadedContent({ appId, contentId }: { readonly appId: string; readonly contentId: string | null }) {
  const api = useApi()
  const user = useCurrentUser()
  const [params] = useSearchParams()
  const wanted = revisionParam(params.get('schemaRevision'))
  // Git Issue 120: `?draft=true` shows the pending draft of the revision.
  const draft = params.get('draft') === 'true'
  const navigate = useNavigate()
  const location = useLocation()
  const toast = useToast()
  const app = useAsync(() => api.apps.get(appId), [api, appId])
  const languages = useAsync(() => loadPickableLanguages(api), [api])
  const languageNames = useLanguageNames()
  const loaded = useAsync(() => load(api, appId, contentId, wanted, draft), [api, appId, contentId, wanted, draft])
  const [prepared, setPrepared] = useState<{ readonly copy: PreparedContentVersion; readonly schema: JsonObject } | null>(null)
  // Set by a draft's review, so the content shown next takes the focus on its title (review).
  const [reviewed, setReviewed] = useState(false)
  const titleFocused = useCallback(() => {
    setReviewed(false)
  }, [])
  const [preparing, setPreparing] = useState<string | null>(null)

  if (app.status === 'error' && isMissing(app.error)) return <AppNotFound id={appId} />
  const failed = [app, languages, loaded].find((r) => r.status === 'error')
  if (failed?.status === 'error') {
    if (app.status === 'ready' && contentId !== null && loaded.status === 'error' && isMissing(loaded.error)) {
      return <ContentNotFound app={app.data} contentId={contentId} revision={wanted} draft={draft} />
    }
    // One promise for the three reloads, so "Try again" shows it is working and ignores presses until all settle.
    const retry = () => Promise.all([app, languages, loaded].map((r) => r.reload()))
    return <LoadFailure message={`Couldn't load the content: ${errorMessage(failed.error)}`} onRetry={retry} />
  }
  if (loaded.status !== 'ready' || languages.status !== 'ready') return <LoadState />
  const data = loaded.data
  const createVersion = async (revision: number, fromVersionId?: string) => {
    if (!data.content) return
    setPreparing(null)
    try {
      const [copy, target] = await Promise.all([
        api.appContents.prepare(appId, data.content.id, { schemaRevision: revision, ...(fromVersionId === undefined ? {} : { fromVersionId }) }),
        revision === data.app.schemaRevision ? Promise.resolve(null) : api.schemas.version(appId, revision),
      ])
      setPrepared({ copy, schema: target?.compiled ?? data.app.schema })
    } catch (e) {
      setPreparing(versionFailureText(e) ?? errorMessage(e))
    }
  }
  const draftReviewed = (revision?: number) => {
    setReviewed(true)
    // A discarded proposed document is gone: the app's page. On a draft's address, its revision's live version;
    // otherwise the same address, loaded again.
    if (data.content?.proposed && revision === undefined) void navigate(appPath(appId))
    else if (draft && data.content) void navigate(contentPath(appId, data.content.id, revision))
    else loaded.reload()
  }
  return (
    <>
      {preparing ? <ErrorText>Couldn’t prepare the copy: {preparing}</ErrorText> : null}
      <ContentForm
        key={prepared ? `prepared:${String(prepared.copy.schemaRevision)}:${prepared.copy.basedOnVersionId ?? ''}` : `${String(data.targetRevision)}:${data.content?.version?.id ?? ''}`}
        app={data.app}
        content={data.content}
        schemaVersions={data.schemaVersions}
        targetRevision={prepared ? prepared.copy.schemaRevision : data.targetRevision}
        schema={prepared ? prepared.schema : data.schema}
        languages={languages.data}
        languageNames={languageNames.status === 'ready' ? languageNames.data : NO_NAMES}
        initialLang={params.get('lang') ?? ''}
        editable={canEdit(user.role)}
        prepared={prepared?.copy ?? null}
        onCreateVersion={(revision, fromVersionId) => void createVersion(revision, fromVersionId)}
        onDiscardPrepared={(saved) => {
          setPrepared(null)
          if (saved) loaded.reload()
        }}
        // Browser check (Git Issue 55): a language version's draft, opened with its pairings, takes the focus on its title too.
        focusTitle={reviewed || (draft && pairingsOf(location.state, data.content?.version?.id) !== undefined)}
        onTitleFocused={titleFocused}
        onDraftReviewed={draftReviewed}
        onDraftReload={() => {
          // A proposed document has no live version: its draft address again, which shows a newer draft if there is one.
          if (data.content?.proposed) loaded.reload()
          else draftReviewed()
        }}
      />
      {/* Git Issue 55: editors make another language's version from a content's live version (not a draft, a copy or a proposal). */}
      {data.content?.version && data.content.version.draftStatus === null && !data.content.proposed && !draft && !prepared && canEdit(user.role) ? (
        <LanguageVersionPanel
          key={data.content.version.id}
          appId={appId}
          content={data.content}
          languages={languages.data}
          onCreated={(created, matched, shown) => {
            toast.show(`Language version created as a draft: "${created.name}" in ${languageNameOf(languageNames.status === 'ready' ? languageNames.data : NO_NAMES, created.langCode)}`)
            if (!shown) return
            const pairings: CreatedPairings = { draftId: created.version?.id ?? '', matched }
            void navigate(draftPath(appId, created.id, created.version?.schemaRevision ?? data.content?.version?.schemaRevision ?? 1), { state: { pairings } })
          }}
        />
      ) : null}
      {/* Git Issue 55 (review): the draft just created, with the pairings it was made from, for its reviewer to check. */}
      {draft && pairingsOf(location.state, data.content?.version?.id) ? (
        <SectionCard title="Pairings in this draft">
          <Muted>The language version that made this draft paired these items: check each one before accepting the draft.</Muted>
          <Pairings matched={pairingsOf(location.state, data.content?.version?.id) ?? []} />
        </SectionCard>
      ) : null}
    </>
  )
}

/** `/apps/:id/contents/new` (editors) and `/apps/:id/contents/:contentId` (spec 008, US4). */
export function ContentFormPage() {
  const { id = '', contentId } = useParams()
  return (
    <>
      <PageHeader title="Game library" />
      <LoadedContent key={`${id}/${contentId ?? ''}`} appId={id} contentId={contentId ?? null} />
    </>
  )
}
