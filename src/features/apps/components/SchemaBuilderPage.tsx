import Link from '@mui/material/Link'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useMemo, useRef, useState, type MouseEvent, type ReactNode } from 'react'
import { Link as RouterDomLink, useParams, useSearchParams } from 'react-router'

import { errorMessage, useApi, type App, type Definition, type ImportedFrom, type ImportResult, type Problem, type SchemaProposal, type SchemaVersion, type SchemaVersionSummary, type VersionSuggestion } from '@/shared/api'
import { proposalReplacedOf, saveFailureOf } from '@/shared/api/schemaErrors'
import { useAsync } from '@/shared/hooks/useAsync'
import { Badge } from '@/shared/ui/badge'
import { Button } from '@/shared/ui/button'
import { Card, CardTitle } from '@/shared/ui/card'
import { useConfirm } from '@/shared/ui/confirm-context'
import { ErrorText, Muted, Row } from '@/shared/ui/layout'
import { LoadFailure } from '@/shared/ui/load-failure'
import { LocalTime } from '@/shared/ui/local-time'
import { LoadState, PageHeader } from '@/shared/ui/page'
import { useLeaveGuard, useUnsavedChanges } from '@/shared/ui/unsaved-changes-context'

import { CheckStatus } from '../builder/CheckStatus'
import { ImportDialog } from '../builder/ImportDialog'
import { PreviewPanel } from '../builder/PreviewPanel'
import { ProblemMarker, ProblemSummary, ProblemText } from '../builder/ProblemSummary'
import { SchemaBuilder, type SchemaBuilderHandle } from '../builder/SchemaBuilder'
import { checkAllowsSave, useSchemaCheck } from '../builder/useSchemaCheck'
import { VersionPanel } from '../builder/VersionPanel'
import { place, rowFor, rowsOf, starterDefinition } from '../model/definition'
import { appPath, appSchemaVersionPath, hasNoSchema, isMissing } from '../model/appRules'
import { AppNotFound } from './AppFormPage'

interface Loaded {
  readonly app: App
  /** The highest revision (what saves compare with and number after); `null` when the app has none. */
  readonly latest: SchemaVersionSummary | null
  /** The version the tree starts from: the latest, or `?from=N`; `null` for an app without a version. */
  readonly start: SchemaVersion | null
  /** Git Issue 119: the schema an engine upload proposed; `null` when none (or when it couldn't be read). */
  readonly proposal: SchemaProposal | null
}

/** Git Issue 119: where the proposal came from, its two actions, and what became of them. */
function ProposalNote({
  proposal,
  opened,
  busy,
  error,
  replaced,
  onOpen,
  onDismiss,
}: {
  readonly proposal: SchemaProposal
  readonly opened: boolean
  readonly busy: boolean
  readonly error: string | null
  /** Set when a newer upload's proposal replaced the one dismissed or saved, which is then shown instead. */
  readonly replaced: boolean
  readonly onOpen: () => void
  readonly onDismiss: () => void
}) {
  return (
    <Stack role="note" aria-label="Proposed schema" sx={{ gap: 0.5 }}>
      <Typography variant="body2" sx={{ fontWeight: 600 }}>
        A game upload proposed a schema: version {proposal.definition.schemaVersion}, uploaded by {proposal.uploadedBy} on <LocalTime value={proposal.createdAt} />.
      </Typography>
      <Typography variant="body2">
        {opened ? 'It is open in the builder: saving a version dismisses it.' : 'Open it to review it in the builder, then save it as a version, or dismiss it.'}
      </Typography>
      <Row>
        {opened ? null : (
          <Button size="sm" onClick={onOpen}>
            Open the proposal
          </Button>
        )}
        <Button variant="outline" size="sm" disabled={busy} onClick={onDismiss}>
          Dismiss
        </Button>
      </Row>
      {replaced ? (
        <Typography role="status" variant="body2">
          A newer game upload proposed a schema since this one was opened, so nothing was dismissed. The newer proposal is shown.
        </Typography>
      ) : null}
      {error ? <ErrorText>{error}</ErrorText> : null}
    </Stack>
  )
}

/** Reads `?from=N` (an older revision to start from, research R18). */
function fromParam(value: string | null): number | undefined {
  if (value === null || !/^[1-9]\d*$/.test(value)) return undefined
  return Number(value)
}

/** What the builder edits from: a version's facts (after a save, the saved one). */
interface Start {
  readonly revision: number
  readonly schemaVersion: string
  readonly active: boolean
  readonly latest: boolean
}

function StartInfo({ start, latest }: { readonly start: Start | null; readonly latest: SchemaVersionSummary | null }) {
  if (start === null) return <Muted>This app has no schema version yet: the builder starts from an empty document, version 1.0.0.</Muted>
  return (
    <Row>
      <Muted>
        Editing from revision {start.revision} (version {start.schemaVersion})
        {latest && latest.revision !== start.revision ? `; the latest is revision ${String(latest.revision)} (version ${latest.schemaVersion}), which changes are compared with` : ''}.
      </Muted>
      {start.active ? <Badge variant="success">Active</Badge> : <Badge variant="outline">Not active</Badge>}
      {start.latest ? <Badge>Latest</Badge> : null}
    </Row>
  )
}

const startOf = (v: SchemaVersionSummary): Start => ({ revision: v.revision, schemaVersion: v.schemaVersion, active: v.active, latest: v.latest })

/** The builder over the loaded definition; it keeps the admin's edits in page state (research R10). */
function Builder({ loaded, openImport = false }: { readonly loaded: Loaded; readonly openImport?: boolean }) {
  const api = useApi()
  const confirm = useConfirm()
  // Moving on from the guard's own history entry replaces it (spec 077, US2), so Back does not need two presses.
  const { go } = useLeaveGuard()
  const appId = loaded.app.id
  const [definition, setDefinition] = useState<Definition>(() => loaded.start?.definition ?? starterDefinition())
  // The tree as last loaded or saved: leaving with anything else asks first (US1 scenario 12).
  const [saved, setSaved] = useState<Definition>(definition)
  const [start, setStart] = useState<Start | null>(loaded.start ? startOf(loaded.start) : null)
  const [latest, setLatest] = useState<SchemaVersionSummary | null>(loaded.latest)
  // Saves send the latest revision the builder has seen, whatever it started from (contract v5 §8.1).
  const [baseRevision, setBaseRevision] = useState<number | null>(loaded.latest?.revision ?? null)
  const [typed, setTyped] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [outcome, setOutcome] = useState<ReactNode>(null)
  const [versionError, setVersionError] = useState<ReactNode>(null)
  const [refused, setRefused] = useState<readonly Problem[]>([])
  const [conflict, setConflict] = useState<number | null>(null)
  // After an import: where it came from (sent with the save) and the import's own notes (US3 scenarios 1, 5).
  const [importedFrom, setImportedFrom] = useState<{ readonly source: ImportedFrom; readonly sourceUrl?: string } | null>(null)
  const [importNotes, setImportNotes] = useState<readonly Problem[]>([])
  // `?import=1` (from the app page of an app without a schema) opens the Import dialog (contract v5.1 §10).
  const [importing, setImporting] = useState(openImport)
  // Git Issue 119: the upload's proposal, whether the tree came from it (its save dismisses it), and its failures.
  const [proposal, setProposal] = useState<SchemaProposal | null>(loaded.proposal)
  const [fromProposal, setFromProposal] = useState(false)
  const [proposalBusy, setProposalBusy] = useState(false)
  const [proposalError, setProposalError] = useState<string | null>(null)
  const [proposalReplaced, setProposalReplaced] = useState(false)
  const builder = useRef<SchemaBuilderHandle>(null)
  // Git Issue 119: where focus goes once Dismiss has taken the note (and itself) away.
  const heading = useRef<HTMLHeadingElement>(null)

  // The version saved: the admin's own, else the latest suggestion, else the tree's (US2 scenarios 1–2).
  const [suggestionSeen, setSuggestionSeen] = useState<VersionSuggestion | null>(null)
  const version = typed ?? suggestionSeen?.suggested ?? definition.schemaVersion
  const checked = useMemo(() => (definition.schemaVersion === version ? definition : { ...definition, schemaVersion: version }), [definition, version])
  const check = useSchemaCheck(appId, checked)
  if (check.lastSuggestion !== suggestionSeen) setSuggestionSeen(check.lastSuggestion)
  const suggestion = check.lastSuggestion

  const rows = rowsOf(definition)
  // Problems are shown only for the definition they were computed for (U4): the hook answers `checking` otherwise.
  const problems = check.state.status === 'ready' ? [...check.state.result.errors, ...check.state.result.warnings] : []
  const placed = place(rows, problems)
  const versionProblems = placed.unplaced.filter((p) => p.code.startsWith('SCHEMA_VERSION'))
  const dirty = definition !== saved || typed !== null

  // Closing the tab, the sidebar and browser Back ask before the edits are lost (spec 077, US2).
  useUnsavedChanges(dirty, 'Your edits to the schema are not saved.')

  const edit = (next: Definition) => {
    setDefinition(next)
    setOutcome(null)
    setRefused([])
  }

  const loadRevision = async (revision: number) => {
    const v = await api.schemas.version(appId, revision)
    setDefinition(v.definition)
    setSaved(v.definition)
    setTyped(null)
    setStart(startOf(v))
    setLatest(v)
    setBaseRevision(v.revision)
    setConflict(null)
    setFromProposal(false)
    setOutcome(<Muted>Loaded revision {v.revision} (version {v.schemaVersion}); your edits were discarded.</Muted>)
  }

  const save = async () => {
    setSaving(true)
    setOutcome(null)
    setVersionError(null)
    setRefused([])
    setConflict(null)
    try {
      const result = await api.schemas.save(appId, { definition: checked, baseRevision, ...(importedFrom ? { importedFrom } : {}) })
      if (baseRevision !== null && result.revision === baseRevision) {
        setOutcome(<Muted>Nothing changed: revision {result.revision} (version {result.schemaVersion}) is still the latest.</Muted>)
      } else {
        setOutcome(
          <Row>
            <Typography role="status" variant="body2">
              {result.active
                ? `Revision ${String(result.revision)} (version ${result.schemaVersion}) saved. It is the active version.`
                : `Revision ${String(result.revision)} (version ${result.schemaVersion}) saved. It is not active yet.`}
            </Typography>
            {result.active ? null : (
              <Link component={RouterDomLink} to={appSchemaVersionPath(appId, result.revision)}>
                Open revision {result.revision} to activate it
              </Link>
            )}
          </Row>,
        )
      }
      setDefinition(checked)
      setSaved(checked)
      setTyped(null)
      setImportedFrom(null)
      setImportNotes([])
      setStart(startOf(result))
      setLatest(result)
      setBaseRevision(result.revision)
      if (fromProposal && proposal) await dismissProposal(proposal, 'The version was saved, but the proposal could not be dismissed')
    } catch (error) {
      const failure = saveFailureOf(error)
      switch (failure?.kind) {
        case 'definition-invalid':
          setRefused([...failure.errors, ...failure.warnings])
          setOutcome(<ErrorText>The server refused the definition: fix the errors listed below.</ErrorText>)
          break
        case 'version-taken':
          setVersionError(`Version ${version} is already used by revision ${String(failure.revision ?? '?')}. Choose another version.`)
          break
        case 'version-not-greater': {
          const suggested = failure.suggested
          setVersionError(
            <>
              The version must be greater than the latest version{failure.latestSchemaVersion ? `, ${failure.latestSchemaVersion}` : ''}.{' '}
              {suggested ? (
                <Button variant="link" size="sm" onClick={() => setTyped(suggested)}>
                  Use {suggested}
                </Button>
              ) : null}
            </>,
          )
          break
        }
        case 'revision-conflict':
          setConflict(failure.latestRevision)
          break
        case undefined:
          setOutcome(<ErrorText>{errorMessage(error)}</ErrorText>)
          break
        default: {
          const unknown: never = failure
          return unknown
        }
      }
    } finally {
      setSaving(false)
    }
  }

  /**
   * Git Issue 119: drops the proposal shown, by its upload; a failure is said with `failure` and leaves the note. When a
   * newer upload has replaced it, nothing is dropped: the newer one is read and shown, and the note says so. True when
   * it was dropped.
   */
  const dismissProposal = async (shown: SchemaProposal, failure: string): Promise<boolean> => {
    setProposalBusy(true)
    setProposalError(null)
    setProposalReplaced(false)
    try {
      await api.schemas.dismissProposal(appId, shown.contentItemId)
      setProposal(null)
      setFromProposal(false)
      return true
    } catch (error) {
      if (proposalReplacedOf(error)) {
        setFromProposal(false)
        setProposalReplaced(true)
        try {
          setProposal(await api.schemas.proposal(appId))
        } catch (reread) {
          setProposalError(`Couldn't read the newer proposal: ${errorMessage(reread)}`)
        }
      } else setProposalError(`${failure}: ${errorMessage(error)}`)
      return false
    } finally {
      setProposalBusy(false)
    }
  }

  const dismiss = async () => {
    const ok = await confirm({ title: 'Dismiss the proposed schema?', description: "The game upload's schema is dropped; the upload itself stays.", confirmLabel: 'Dismiss', destructive: true })
    if (ok && proposal && (await dismissProposal(proposal, "Couldn't dismiss the proposal"))) heading.current?.focus()
  }

  /** Puts an import's (or the proposal's) definition in the tree; false when the admin kept their edits. */
  const imported = async (result: ImportResult, proposed = false): Promise<boolean> => {
    if (dirty) {
      const ok = await confirm({ title: 'Replace your edits?', description: 'The imported schema replaces the fields you edited, which are not saved.', confirmLabel: 'Replace', destructive: true })
      if (!ok) return false
    }
    setFromProposal(proposed)
    edit(result.definition)
    // An import keeps its own version (§3.4 rule 5); the suggestion is offered next to it.
    setTyped(result.definition.schemaVersion)
    setImportedFrom(result.sourceUrl ? { source: result.source, sourceUrl: result.sourceUrl } : { source: result.source })
    setImportNotes([...result.errors, ...result.warnings].filter((p) => p.code.startsWith('IMPORT')))
    setOutcome(
      proposed ? (
        <Muted>Opened the proposal from the game upload. Review it, then save a version.</Muted>
      ) : (
        <Muted>Imported {result.source === 'import-app-url' ? `from ${result.sourceUrl ?? 'the app URL'}` : 'from the file'}. Review it, then save a version.</Muted>
      ),
    )
    return true
  }

  const back = async (event: MouseEvent) => {
    if (!dirty) return
    event.preventDefault()
    const ok = await confirm({ title: 'Discard your changes?', description: 'Your edits to the schema are not saved.', confirmLabel: 'Discard', destructive: true })
    if (ok) await go(appPath(appId))
  }

  return (
    <Stack sx={{ gap: 2 }}>
      <Card aria-labelledby="schema-builder-title">
        <Row>
          <CardTitle id="schema-builder-title" ref={heading} tabIndex={-1}>
            Schema of {loaded.app.name}
          </CardTitle>
          <Stack direction="row" sx={{ ml: 'auto', gap: 1 }}>
            <Button variant="outline" size="sm" onClick={() => setImporting(true)}>
              Import
            </Button>
            <Button asChild variant="outline" size="sm">
              <RouterDomLink to={appPath(appId)} onClick={(event) => void back(event)}>
                Back to app
              </RouterDomLink>
            </Button>
          </Stack>
        </Row>
        <StartInfo start={start} latest={latest} />
        {proposal ? (
          <ProposalNote
            proposal={proposal}
            opened={fromProposal}
            busy={proposalBusy}
            error={proposalError}
            replaced={proposalReplaced}
            onOpen={() => {
              setProposalReplaced(false)
              void imported(proposal, true)
            }}
            onDismiss={() => void dismiss()}
          />
        ) : null}
        {hasNoSchema(loaded.app) && start === null ? (
          <Stack role="note" sx={{ gap: 0.5 }}>
            <Typography variant="body2" sx={{ fontWeight: 600 }}>
              This app has no schema yet: build its first version here, or import a JSON Schema.
            </Typography>
            <Typography variant="body2">Its first saved version becomes active.</Typography>
            <Row>
              <Button size="sm" onClick={() => setImporting(true)}>
                Import a JSON Schema
              </Button>
            </Row>
          </Stack>
        ) : loaded.app.schemaStatus === 'needs-import' && start === null ? (
          <Stack role="note" sx={{ gap: 0.5 }}>
            <Typography variant="body2" sx={{ fontWeight: 600 }}>
              This app needs an import: its stored schema could not become a version.
            </Typography>
            {loaded.app.schemaProblems.map((problem, i) => (
              <Typography key={i} variant="body2">
                <ProblemText problem={problem} />
              </Typography>
            ))}
            <Row>
              <Button size="sm" onClick={() => setImporting(true)}>
                Import a JSON Schema
              </Button>
            </Row>
          </Stack>
        ) : null}
        <CheckStatus state={check.state} onRetry={check.retry} />
        {importNotes.length ? (
          <Stack component="ul" aria-label="Import notes" sx={{ listStyle: 'none', m: 0, p: 0, gap: 0.5 }}>
            {importNotes.map((problem, i) => (
              <li key={i}>
                <ProblemText problem={problem} />
              </li>
            ))}
          </Stack>
        ) : null}
      </Card>
      <ImportDialog app={loaded.app} open={importing} onOpenChange={setImporting} onImported={(result) => void imported(result)} />
      <VersionPanel
        version={version}
        typed={typed !== null}
        suggestion={suggestion}
        onVersionChange={(next) => {
          setTyped(next)
          setVersionError(null)
        }}
        onUseSuggested={() => setTyped(null)}
        versionProblems={versionProblems}
        versionError={versionError}
        canSave={checkAllowsSave(check.state)}
        saving={saving}
        onSave={() => void save()}
        onSelect={(at) => {
          const row = rowFor(rows, at)
          if (row) builder.current?.select(row.pointer)
        }}
        outcome={
          <>
            {outcome}
            {refused.length ? (
              <Stack component="ul" aria-label="Refused because" sx={{ listStyle: 'none', m: 0, p: 0, gap: 0.5 }}>
                {refused.map((problem, i) => (
                  <li key={i}>
                    <ProblemText problem={problem} />
                  </li>
                ))}
              </Stack>
            ) : null}
            {conflict !== null ? (
              <Stack role="alert" sx={{ gap: 1 }}>
                <Typography variant="body2">Another admin saved revision {conflict} while you were editing. Nothing was saved.</Typography>
                <Row>
                  <Button
                    size="sm"
                    onClick={() => {
                      setBaseRevision(conflict)
                      setLatest(latest && { ...latest, revision: conflict })
                      setConflict(null)
                      setOutcome(<Muted>Your edits now build on revision {conflict}: the changes listed compare with it. Save again when ready.</Muted>)
                    }}
                  >
                    Keep my edits
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      void confirm({ title: `Load revision ${String(conflict)}?`, description: 'Your edits are discarded.', confirmLabel: 'Load', destructive: true }).then(
                        (ok) => (ok ? loadRevision(conflict) : undefined),
                      )
                    }
                  >
                    Load revision {conflict}
                  </Button>
                </Row>
              </Stack>
            ) : null}
          </>
        }
      />
      <SchemaBuilder
        ref={builder}
        definition={definition}
        onChange={edit}
        decorate={(row) => <ProblemMarker problems={placed.byRow.get(row.pointer) ?? []} />}
        rowDetails={(row) => {
          const here = placed.byRow.get(row.pointer) ?? []
          return here.length ? (
            <Stack component="ul" aria-label="Problems here" sx={{ listStyle: 'none', m: 0, p: 0, gap: 0.5 }}>
              {here.map((problem, i) => (
                <li key={i}>
                  <ProblemText problem={problem} />
                </li>
              ))}
            </Stack>
          ) : null
        }}
      />
      {check.state.status === 'ready' ? <ProblemSummary problems={problems} rows={rows} onSelect={(pointer) => builder.current?.select(pointer)} /> : null}
      <PreviewPanel schema={check.lastCompiled} stale={!(check.state.status === 'ready' && check.state.result.compiled === check.lastCompiled)} />
    </Stack>
  )
}

/** `/apps/:id/schema` (admins): the schema builder (spec 013, US1). */
export function SchemaBuilderPage() {
  const { id = '' } = useParams()
  const [search] = useSearchParams()
  const from = fromParam(search.get('from'))
  const api = useApi()
  const loaded = useAsync(async (): Promise<Loaded> => {
    // A proposal that can't be read doesn't stop the builder (Git Issue 119).
    const [app, versions, proposal] = await Promise.all([api.apps.get(id), api.schemas.versions(id), api.schemas.proposal(id).catch(() => null)])
    const latest = versions[0] ?? null
    const revision = from ?? latest?.revision
    const start = revision === undefined ? null : await api.schemas.version(id, revision)
    return { app, latest, start, proposal }
  }, [api, id, from])
  let body: ReactNode
  if (loaded.status === 'error' && isMissing(loaded.error)) body = <AppNotFound id={id} />
  else if (loaded.status === 'error') {
    body = <LoadFailure message={`Couldn't load the schema: ${errorMessage(loaded.error)}`} onRetry={loaded.reload} />
  } else if (loaded.status === 'ready') {
    body = <Builder key={`${loaded.data.app.id}:${String(loaded.data.start?.revision ?? 0)}`} loaded={loaded.data} openImport={search.get('import') === '1'} />
  } else body = <LoadState />
  return (
    <>
      <PageHeader title="Game library" />
      {body}
    </>
  )
}
