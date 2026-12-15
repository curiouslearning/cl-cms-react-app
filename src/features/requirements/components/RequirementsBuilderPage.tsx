import Link from '@mui/material/Link'
import Stack from '@mui/material/Stack'
import { useEffect, useRef, useState, type ChangeEvent, type MouseEvent } from 'react'
import { Link as RouterDomLink, useSearchParams } from 'react-router'

import {
  ApiError,
  errorMessage,
  useApi,
  type Language,
  type RequirementAssetType,
  type RequirementCheck,
  type RequirementRule,
  type RequirementSavedSource,
  type RequirementScope,
  type RequirementSeverity,
} from '@/shared/api'
import { useAsync } from '@/shared/hooks/useAsync'
import { loadPickableLanguages } from '@/shared/hooks/usePickableLanguages'
import { Badge } from '@/shared/ui/badge'
import { Button } from '@/shared/ui/button'
import { useConfirm } from '@/shared/ui/confirm-context'
import { SectionCard } from '@/shared/ui/section-card'
import { Input } from '@/shared/ui/input'
import { Label } from '@/shared/ui/label'
import { ErrorText, Field, FieldGrid, Muted, Row } from '@/shared/ui/layout'
import { NativeSelect } from '@/shared/ui/native-select'
import { LoadState, PageHeader } from '@/shared/ui/page'
import { Textarea } from '@/shared/ui/textarea'
import { useToast } from '@/shared/ui/toast-context'
import { useLeaveGuard, useUnsavedChanges } from '@/shared/ui/unsaved-changes-context'

import {
  ASSET_TYPE_LABELS,
  activityLibraryPath,
  builderPath,
  draftOf,
  draftProblems,
  emptyDraft,
  REQUIREMENT_ASSET_TYPES,
  requirementsFile,
  ruleOf,
  scopeName,
  SOURCE_LABELS,
  versionsPath,
  type RuleDraft,
} from '../model/requirements'
import { CheckResultTable } from './RequirementTables'
import { useScope } from './useScope'

/** What the form was filled from: a saved version, the built-in draft, or nothing. */
type Origin =
  | {
      readonly kind: 'version'
      readonly revision: number
      readonly source: RequirementSavedSource
      readonly active: boolean
      readonly latestRevision: number
      /** The active version, or null when none is. */
      readonly activeRevision: number | null
    }
  | { readonly kind: 'built-in' }
  | { readonly kind: 'empty' }

interface Start {
  readonly note: string
  readonly rules: readonly RequirementRule[]
  /** The latest saved version, which a save must start from (D3) whatever the form started from; null when none. */
  readonly baseRevision: number | null
  readonly origin: Origin
}

interface Loaded {
  readonly from: Start
  readonly languages: readonly Language[]
}

/** Follows a link, after asking first when the form holds unsaved edits. */
type Leave = (event: MouseEvent, to: string) => Promise<void>

/** `?from=N`: an older version to start from instead of the latest. */
function fromParam(value: string | null): number | undefined {
  if (value === null || !/^[1-9]\d*$/.test(value)) return undefined
  return Number(value)
}

/** A field's error message, below the field; the field points at it with `aria-describedby`. */
function FieldError({ id, message }: { readonly id: string; readonly message: string | undefined }) {
  return message === undefined ? null : <ErrorText id={id}>{message}</ErrorText>
}

function RuleEditor({
  index,
  draft,
  count,
  onChange,
  onMove,
  onRemove,
}: {
  readonly index: number
  readonly draft: RuleDraft
  readonly count: number
  readonly onChange: (draft: RuleDraft) => void
  readonly onMove: (by: -1 | 1) => void
  readonly onRemove: () => void
}) {
  const id = `rule-${String(index)}`
  const problems = draftProblems(draft)
  const set = (field: keyof RuleDraft) => (event: ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    onChange({ ...draft, [field]: event.target.value })
  return (
    <SectionCard
      title={`Rule ${String(index + 1)}: ${draft.label || draft.key || 'untitled'}`}
      action={
        <Row gap={0.5}>
          <Button variant="ghost" size="sm" disabled={index === 0} onClick={() => onMove(-1)} aria-label={`Move rule ${String(index + 1)} up`}>
            Up
          </Button>
          <Button variant="ghost" size="sm" disabled={index === count - 1} onClick={() => onMove(1)} aria-label={`Move rule ${String(index + 1)} down`}>
            Down
          </Button>
          <Button variant="ghost" size="sm" onClick={onRemove} aria-label={`Remove rule ${String(index + 1)}`}>
            Remove
          </Button>
        </Row>
      }
    >
      <FieldGrid columns={3}>
        <Field>
          <Label htmlFor={`${id}-key`}>Key</Label>
          <Input id={`${id}-key`} value={draft.key} onChange={set('key')} placeholder="letters" />
        </Field>
        <Field>
          <Label htmlFor={`${id}-label`}>Label</Label>
          <Input id={`${id}-label`} value={draft.label} onChange={set('label')} placeholder="Letters with their sounds" />
        </Field>
        <Field>
          <Label htmlFor={`${id}-type`}>Item type</Label>
          <NativeSelect
            id={`${id}-type`}
            value={draft.assetType}
            onChange={(e) => onChange({ ...draft, assetType: e.target.value as RequirementAssetType })}
          >
            {REQUIREMENT_ASSET_TYPES.map((type) => (
              <option key={type} value={type}>
                {ASSET_TYPE_LABELS[type]}
              </option>
            ))}
          </NativeSelect>
        </Field>
        <Field>
          <Label htmlFor={`${id}-tag`}>Only items tagged (words only)</Label>
          <Input id={`${id}-tag`} value={draft.tag} disabled={draft.assetType !== 'word'} onChange={set('tag')} placeholder="ftm" />
        </Field>
        <Field>
          <Label htmlFor={`${id}-used`}>Only items used by app (id)</Label>
          <Input id={`${id}-used`} value={draft.usedBy} onChange={set('usedBy')} placeholder="any, none or an app id" />
        </Field>
        <Field>
          <Label htmlFor={`${id}-min`}>Minimum count</Label>
          <Input
            id={`${id}-min`}
            type="number"
            min={0}
            value={draft.minCount}
            aria-invalid={problems.minCount !== undefined}
            aria-describedby={problems.minCount === undefined ? undefined : `${id}-min-error`}
            onChange={set('minCount')}
          />
          <FieldError id={`${id}-min-error`} message={problems.minCount} />
        </Field>
        <Field>
          <Label htmlFor={`${id}-all`}>Which items must pass</Label>
          <NativeSelect
            id={`${id}-all`}
            value={draft.allMustPass ? 'all' : 'minimum'}
            onChange={(e) => onChange({ ...draft, allMustPass: e.target.value === 'all' })}
          >
            <option value="minimum">At least the minimum count</option>
            <option value="all">Every matching item (the minimum is a floor)</option>
          </NativeSelect>
        </Field>
        <Field>
          <Label htmlFor={`${id}-audio`}>Audio required</Label>
          <NativeSelect
            id={`${id}-audio`}
            value={draft.audio}
            onChange={(e) => onChange({ ...draft, audio: e.target.value as RuleDraft['audio'] })}
          >
            <option value="off">No</option>
            <option value="blocking">Yes, blocking</option>
            <option value="warning">Yes, as a warning</option>
          </NativeSelect>
        </Field>
        <Field>
          <Label htmlFor={`${id}-max`}>Longest text (characters as a reader sees them, empty for no limit)</Label>
          <Input
            id={`${id}-max`}
            type="number"
            min={1}
            value={draft.maxLength}
            aria-invalid={problems.maxLength !== undefined}
            aria-describedby={problems.maxLength === undefined ? undefined : `${id}-max-error`}
            onChange={set('maxLength')}
          />
          <FieldError id={`${id}-max-error`} message={problems.maxLength} />
        </Field>
        <Field>
          <Label htmlFor={`${id}-max-severity`}>Too long is</Label>
          <NativeSelect
            id={`${id}-max-severity`}
            value={draft.maxSeverity}
            disabled={!draft.maxLength.trim()}
            onChange={(e) => onChange({ ...draft, maxSeverity: e.target.value as RequirementSeverity })}
          >
            <option value="warning">A warning</option>
            <option value="blocking">Blocking</option>
          </NativeSelect>
        </Field>
        <Field>
          <Label htmlFor={`${id}-stones`}>Most stones (words only, empty for no limit)</Label>
          <Input
            id={`${id}-stones`}
            type="number"
            min={1}
            value={draft.maxStones}
            disabled={draft.assetType !== 'word'}
            aria-invalid={problems.maxStones !== undefined}
            aria-describedby={problems.maxStones === undefined ? undefined : `${id}-stones-error`}
            onChange={set('maxStones')}
          />
          <FieldError id={`${id}-stones-error`} message={problems.maxStones} />
        </Field>
        <Field>
          <Label htmlFor={`${id}-stones-severity`}>Too many stones is</Label>
          <NativeSelect
            id={`${id}-stones-severity`}
            value={draft.stonesSeverity}
            disabled={draft.assetType !== 'word' || !draft.maxStones.trim()}
            onChange={(e) => onChange({ ...draft, stonesSeverity: e.target.value as RequirementSeverity })}
          >
            <option value="warning">A warning</option>
            <option value="blocking">Blocking</option>
          </NativeSelect>
        </Field>
      </FieldGrid>
    </SectionCard>
  )
}

/** Says what the form started from, and offers the active version when the form started from another one. */
function StartInfo({ scope, origin, onLeave }: { readonly scope: RequirementScope; readonly origin: Origin; readonly onLeave: Leave }) {
  switch (origin.kind) {
    case 'built-in':
      return <Muted>Started from the built-in draft: this game has no saved version yet.</Muted>
    case 'empty':
      return <Muted>Started from an empty list: nothing is saved for it yet.</Muted>
    case 'version': {
      const { revision, source, active, latestRevision, activeRevision } = origin
      const toActive = activeRevision === null ? null : builderPath(scope, activeRevision)
      return (
        <Row gap={1}>
          <Muted>
            Editing from version {revision}, {SOURCE_LABELS[source]}
            {revision === latestRevision ? '' : `; the latest is version ${String(latestRevision)}`}.
          </Muted>
          {active ? <Badge variant="success">Active</Badge> : <Badge variant="outline">Not active</Badge>}
          {revision === latestRevision ? <Badge>Latest</Badge> : null}
          {active ? null : toActive === null ? (
            <Muted>No version is active yet.</Muted>
          ) : (
            <Link component={RouterDomLink} to={toActive} onClick={(event: MouseEvent) => void onLeave(event, toActive)}>
              Start from the active version ({activeRevision}) instead
            </Link>
          )}
        </Row>
      )
    }
    default: {
      const unknown: never = origin
      return unknown
    }
  }
}

/** Edit a game's or a book's list, dry-run it, and save it as a new version (piece 10, D3). Admins only. */
export function RequirementsBuilderPage() {
  const api = useApi()
  const confirm = useConfirm()
  // Moving on from the guard's own history entry replaces it (spec 077, US2), so Back does not need two presses.
  const { go } = useLeaveGuard()
  const scope = useScope()
  const { engineSlug, coreSlug } = scope
  const [search] = useSearchParams()
  const from = fromParam(search.get('from'))
  // Whether the form holds unsaved edits (the form reports it), so the page's own links ask before leaving.
  const [dirty, setDirty] = useState(false)

  const start = useAsync(async (): Promise<Loaded> => {
    const [versions, languages] = await Promise.all([api.requirements.versions({ engineSlug, coreSlug }), loadPickableLanguages(api)])
    const latest = versions[0]
    if (latest) {
      // `?from=N` starts from another version; an unknown one falls back to the latest.
      const chosen = (from === undefined ? undefined : versions.find((v) => v.revision === from)) ?? latest
      const version = await api.requirements.version({ engineSlug, coreSlug }, chosen.revision)
      return {
        from: {
          note: version.note,
          rules: version.rules,
          baseRevision: latest.revision,
          origin: {
            kind: 'version',
            revision: version.revision,
            source: version.source,
            active: version.active,
            latestRevision: latest.revision,
            activeRevision: versions.find((v) => v.active)?.revision ?? null,
          },
        },
        languages,
      }
    }
    if (coreSlug !== null) return { from: { note: '', rules: [], baseRevision: null, origin: { kind: 'empty' } }, languages }
    // A game with no saved list starts from its built-in draft, when it has one.
    const draft = await api.requirements.get({ engineSlug, coreSlug }).catch((error: unknown) => {
      if (error instanceof ApiError && error.status === 404) return null
      throw error
    })
    return {
      from: { note: draft?.note ?? '', rules: draft?.rules ?? [], baseRevision: null, origin: draft ? { kind: 'built-in' } : { kind: 'empty' } },
      languages,
    }
  }, [api, engineSlug, coreSlug, from])

  const leave: Leave = async (event, to) => {
    if (!dirty) return
    event.preventDefault()
    const ok = await confirm({
      title: 'Discard your changes?',
      description: 'Your edits to this list are not saved.',
      confirmLabel: 'Discard',
      destructive: true,
    })
    if (ok) await go(to)
  }

  const origin = start.status === 'ready' ? start.data.from.origin : null
  const startKey = origin?.kind === 'version' ? String(origin.revision) : (origin?.kind ?? '')

  return (
    <>
      <PageHeader
        title="Edit requirements"
        description={`The list for ${scopeName(scope)}. Saving makes a new version; the first version becomes active, later ones wait until you activate them.${coreSlug === null ? '' : " A book rule replaces the game's rule with the same key; other book rules are added."}`}
        actions={
          <Row gap={1}>
            <Button asChild variant="outline" size="sm">
              <RouterDomLink to={versionsPath(scope)} onClick={(event) => void leave(event, versionsPath(scope))}>
                Versions
              </RouterDomLink>
            </Button>
            <Button asChild variant="outline" size="sm">
              <RouterDomLink to={activityLibraryPath(scope)} onClick={(event) => void leave(event, activityLibraryPath(scope))}>
                Back to the activity library
              </RouterDomLink>
            </Button>
          </Row>
        }
      />
      {start.status === 'ready' ? (
        <BuilderForm
          key={`${engineSlug}/${coreSlug ?? ''}/${startKey}`}
          scope={scope}
          loaded={start.data}
          onDirtyChange={setDirty}
          onLeave={leave}
        />
      ) : (
        <LoadState error={start.status === 'error' ? errorMessage(start.error) : undefined} />
      )}
    </>
  )
}

function BuilderForm({
  scope,
  loaded,
  onDirtyChange,
  onLeave,
}: {
  readonly scope: RequirementScope
  readonly loaded: Loaded
  readonly onDirtyChange: (dirty: boolean) => void
  readonly onLeave: Leave
}) {
  const api = useApi()
  const toast = useToast()
  const { go } = useLeaveGuard()
  const [note, setNote] = useState(loaded.from.note)
  const [drafts, setDrafts] = useState<readonly RuleDraft[]>(() => loaded.from.rules.map(draftOf))
  const [language, setLanguage] = useState(loaded.languages.find((l) => l.code === 'en')?.code ?? loaded.languages[0]?.code ?? '')
  const [dryRun, setDryRun] = useState<RequirementCheck | null>(null)
  const [busy, setBusy] = useState(false)

  // The form as loaded: leaving with anything else asks first.
  const [loadedDrafts] = useState(() => JSON.stringify(loaded.from.rules.map(draftOf)))
  const dirty = note !== loaded.from.note || JSON.stringify(drafts) !== loadedDrafts
  // A number field that can't be sent (finding 10: an emptied minimum count is not 0).
  const invalid = drafts.some((draft) => Object.keys(draftProblems(draft)).length > 0)

  useEffect(() => {
    onDirtyChange(dirty)
  }, [dirty, onDirtyChange])

  // Closing the tab, the sidebar and browser Back ask before the edits are lost (spec 077, US2).
  useUnsavedChanges(dirty, 'Your edits to this list are not saved.')

  const rules = () => drafts.map(ruleOf)

  const update = (index: number, draft: RuleDraft) => setDrafts(drafts.map((d, i) => (i === index ? draft : d)))
  const move = (index: number, by: -1 | 1) => {
    const next = [...drafts]
    const [moved] = next.splice(index, 1)
    if (moved) next.splice(index + by, 0, moved)
    setDrafts(next)
  }

  const runDry = async () => {
    setBusy(true)
    try {
      setDryRun(await api.requirements.dryRun(scope, language, rules()))
    } catch (e) {
      toast.show(errorMessage(e), 'error')
    } finally {
      setBusy(false)
    }
  }

  const save = async () => {
    setBusy(true)
    try {
      const saved = await api.requirements.save(scope, { note: note.trim(), rules: rules(), baseRevision: loaded.from.baseRevision })
      toast.show(`Saved version ${String(saved.revision)}${saved.active ? ', now active' : '. Activate it on the versions page to use it'}`)
      void go(versionsPath(scope))
    } catch (e) {
      toast.show(errorMessage(e), 'error')
    } finally {
      setBusy(false)
    }
  }

  const fileInput = useRef<HTMLInputElement>(null)
  const importFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    try {
      const imported = await api.requirements.importFile(scope, JSON.parse(await file.text()) as unknown)
      toast.show(
        imported.created
          ? `Imported as version ${String(imported.revision)}${imported.active ? ', now active' : ''}`
          : `Same rules as version ${String(imported.revision)}: nothing saved`,
      )
      void go(versionsPath(scope))
    } catch (e) {
      toast.show(e instanceof SyntaxError ? 'That file is not JSON' : errorMessage(e), 'error')
    }
  }

  const download = () => {
    const blob = new Blob([JSON.stringify(requirementsFile(note.trim(), rules()), null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = 'asset-requirements.json'
    link.click()
    URL.revokeObjectURL(url)
  }

  const fixFirst = invalid ? <Muted>Fix the fields with an error message first.</Muted> : null

  return (
    <Stack sx={{ gap: 2 }}>
      <StartInfo scope={scope} origin={loaded.from.origin} onLeave={onLeave} />
      <Field>
        <Label htmlFor="req-note">Note (what changed and why)</Label>
        <Textarea id="req-note" value={note} onChange={(e) => setNote(e.target.value)} rows={2} />
      </Field>
      {drafts.map((draft, index) => (
        <RuleEditor
          key={index}
          index={index}
          draft={draft}
          count={drafts.length}
          onChange={(next) => update(index, next)}
          onMove={(by) => move(index, by)}
          onRemove={() => setDrafts(drafts.filter((_, i) => i !== index))}
        />
      ))}
      <Row gap={1}>
        <Button variant="outline" onClick={() => setDrafts([...drafts, emptyDraft(drafts.length)])}>
          Add rule
        </Button>
      </Row>

      <SectionCard title="Dry run">
        <Stack sx={{ gap: 1.5 }}>
          <Muted>Checks this unsaved list against one language. Nothing is stored.</Muted>
          <Row gap={1}>
            <NativeSelect compact aria-label="Dry-run language" value={language} onChange={(e) => setLanguage(e.target.value)}>
              {loaded.languages.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.displayName} ({l.code})
                </option>
              ))}
            </NativeSelect>
            <Button variant="outline" size="sm" disabled={busy || !language || invalid} onClick={() => void runDry()}>
              Run dry run
            </Button>
            {fixFirst}
          </Row>
          {dryRun ? <CheckResultTable result={dryRun} /> : null}
        </Stack>
      </SectionCard>

      <Row gap={1}>
        <Button disabled={busy || invalid} onClick={() => void save()}>
          Save as new version
        </Button>
        <Button variant="outline" disabled={invalid} onClick={download}>
          Download as asset-requirements.json
        </Button>
        {/* A real button opens the hidden file input: a <label role="button"> is not a role axe allows on a label. */}
        <Button variant="outline" onClick={() => fileInput.current?.click()}>
          Import a file
        </Button>
        <input ref={fileInput} type="file" accept=".json,application/json" hidden tabIndex={-1} onChange={(e) => void importFile(e)} />
        {fixFirst}
      </Row>
    </Stack>
  )
}
