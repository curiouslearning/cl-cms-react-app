import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'
import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'

import { canEdit, useCurrentUser } from '@/features/auth'
import {
  errorMessage,
  useApi,
  type InventoryItem,
  type Language,
  type ManifestDetail,
  type ManifestDraft,
  type ManifestEntry,
  type ManifestType,
  type ResolvedEntry,
} from '@/shared/api'
import { Button } from '@/shared/ui/button'
import { Card, CardTitle } from '@/shared/ui/card'
import { useConfirm } from '@/shared/ui/confirm-context'
import { Input } from '@/shared/ui/input'
import { Label } from '@/shared/ui/label'
import { Code, ErrorText, Field, Muted, Row } from '@/shared/ui/layout'
import { NativeSelect } from '@/shared/ui/native-select'
import { PageHeader } from '@/shared/ui/page'
import { useToast } from '@/shared/ui/toast-context'

import {
  applyLanguage,
  emptyDraft,
  isProtected,
  isReadOnly,
  stashKey,
  toDraft,
  validateDraft,
  type EntriesChange,
} from '../model/manifestModel'
import { ManifestContent } from './ManifestContent'

export interface ManifestEditorProps {
  /** `null` for a new manifest. */
  readonly detail: ManifestDetail | null
  readonly languages: readonly Language[]
  /** Every language's name, retired ones too. */
  readonly languageNames: ReadonlyMap<string, string>
  readonly items: readonly InventoryItem[]
}

export function ManifestEditor({ detail, languages, languageNames, items }: ManifestEditorProps) {
  const api = useApi()
  const user = useCurrentUser()
  const confirm = useConfirm()
  const toast = useToast()
  const navigate = useNavigate()
  const [id, setId] = useState<string | null>(detail?.manifest.id ?? null)
  const [draft, setDraft] = useState<ManifestDraft>(detail ? toDraft(detail.manifest) : emptyDraft())
  const [resolved, setResolved] = useState<readonly ResolvedEntry[]>(detail?.resolved ?? [])
  const [stash, setStash] = useState<ReadonlyMap<string, ManifestEntry>>(new Map())
  const [error, setError] = useState<string | null>(null)
  const protectedManifest = isProtected(draft)
  const readOnly = isReadOnly(canEdit(user.role), draft)
  const isLanguage = draft.type === 'language'

  const update = (patch: Partial<ManifestDraft>) => setDraft((d) => ({ ...d, ...patch }))

  const pickLanguage = (code: string) => {
    const langCode = code || null
    const { draft: next, dropped } = applyLanguage(draft, langCode, languages)
    if (dropped.length) {
      // Remember the dropped entries' settings for this editor session, and keep `resolved` index-aligned.
      setStash((current) => new Map([...current, ...dropped.map((e) => [stashKey(e), e] as const)]))
      const kept = draft.entries.map((e, i) => (e.langCode === langCode ? i : -1)).filter((i) => i >= 0)
      setResolved((r) => kept.flatMap((i) => r[i] ?? []))
    }
    setDraft(next)
  }

  /** Applies new entries; saved manifests persist checklist changes immediately (as the old page did). */
  const changeEntries = async (entries: readonly ManifestEntry[], mode: EntriesChange) => {
    const next = { ...draft, entries }
    setDraft(next)
    if (mode === 'local') return
    try {
      if (mode === 'persist' && id) {
        const saved = await api.manifests.update(id, next)
        setDraft(toDraft(saved.manifest))
        setResolved(saved.resolved)
        return
      }
      setResolved(await api.manifests.validate(entries))
    } catch (e) {
      toast.show(errorMessage(e), 'error')
      setResolved([])
    }
  }

  const save = async (event: FormEvent) => {
    event.preventDefault()
    const problem = validateDraft(draft)
    setError(problem)
    if (problem) return
    try {
      const saved = id ? await api.manifests.update(id, draft) : await api.manifests.create(draft)
      setDraft(toDraft(saved.manifest))
      setResolved(saved.resolved)
      toast.show('Manifest saved')
      if (!id) {
        setId(saved.manifest.id)
        await navigate(`/manifests/${encodeURIComponent(saved.manifest.id)}`, { replace: true })
      }
    } catch (e) {
      setError(errorMessage(e))
    }
  }

  const remove = async () => {
    if (!id) return
    const ok = await confirm({
      title: `Delete manifest "${draft.name}"?`,
      description: 'Devices pointed at its URL will get a 404. This cannot be undone.',
      confirmLabel: 'Delete',
      destructive: true,
    })
    if (!ok) return
    try {
      await api.manifests.remove(id)
      toast.show('Deleted')
      await navigate('/manifests')
    } catch (e) {
      toast.show(errorMessage(e), 'error')
    }
  }

  const title = id ? 'Edit manifest' : 'New manifest'
  return (
    <>
      <PageHeader title="Manifests" />
      <Card aria-label={title}>
        <Row>
          <CardTitle>{title}</CardTitle>
          <Box sx={{ ml: 'auto' }}><Row>
            {id ? (
              <Button asChild variant="outline" size="sm">
                <a href={api.manifests.publicUrl(id)} target="_blank" rel="noreferrer">
                  View JSON
                </a>
              </Button>
            ) : null}
            {id && canEdit(user.role) && !protectedManifest ? (
              <Button variant="destructive" size="sm" onClick={() => void remove()}>
                Delete
              </Button>
            ) : null}
            <Button asChild variant="outline" size="sm">
              <Link to="/manifests">Back</Link>
            </Button>
          </Row></Box>
        </Row>
        {protectedManifest ? (
          <Muted>
            This manifest is protected — entries are added automatically when users upload language content. It cannot be
            edited or deleted.
          </Muted>
        ) : null}
        {id ? (
          <Muted>
            Static URL: <Code>{api.manifests.publicUrl(id)}</Code>
          </Muted>
        ) : null}
        <Stack component="form" onSubmit={(e) => void save(e)} noValidate sx={{ gap: 1.5 }}>
          <Box component="fieldset" disabled={readOnly} sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, border: 0, m: 0, p: 0, minWidth: 0 }}>
            <Field>
              <Label htmlFor="mf-name">Name / title</Label>
              <Input id="mf-name" value={draft.name} onChange={(e) => update({ name: e.target.value })} />
            </Field>
            <Field>
              <Label htmlFor="mf-type">Type</Label>
              <NativeSelect
                id="mf-type"
                value={draft.type}
                onChange={(e) => {
                  const type: ManifestType = e.target.value === 'language' ? 'language' : 'other'
                  update({ type, langCode: type === 'language' ? draft.langCode : null })
                }}
              >
                <option value="language">language (one per language)</option>
                <option value="other">other (tests, studies, pilots — dev-only)</option>
              </NativeSelect>
            </Field>
            {isLanguage ? (
              <Field>
                <Label htmlFor="mf-lang">Language code</Label>
                <NativeSelect id="mf-lang" value={draft.langCode ?? ''} onChange={(e) => pickLanguage(e.target.value)}>
                  <option value="">—</option>
                  {/* A language retired after this manifest was made stays as its current value only (spec 017, D7). */}
                  {draft.langCode && !languages.some((l) => l.code === draft.langCode) ? (
                    <option value={draft.langCode}>
                      {draft.langCode}
                      {languageNames.has(draft.langCode) ? ` — ${languageNames.get(draft.langCode) ?? ''}` : ''}
                    </option>
                  ) : null}
                  {languages.map((l) => (
                    <option key={l.code} value={l.code}>
                      {l.code} — {l.displayName}
                    </option>
                  ))}
                </NativeSelect>
              </Field>
            ) : null}
            <Field>
              <Label htmlFor="mf-enabled">Enabled</Label>
              <NativeSelect id="mf-enabled" value={draft.enabled ? 'true' : 'false'} onChange={(e) => update({ enabled: e.target.value === 'true' })}>
                <option value="true">enabled</option>
                <option value="false">disabled</option>
              </NativeSelect>
            </Field>
            {isLanguage ? (
              <>
                <Field>
                  <Label htmlFor="mf-display">Display name</Label>
                  <Input id="mf-display" value={draft.displayName} onChange={(e) => update({ displayName: e.target.value })} />
                </Field>
                <Field>
                  <Label htmlFor="mf-native">Native name</Label>
                  <Input id="mf-native" value={draft.displayNameNative} onChange={(e) => update({ displayNameNative: e.target.value })} />
                </Field>
              </>
            ) : null}
            <Box sx={{ display: 'grid', gap: 0.75, gridColumn: { sm: 'span 2' } }}>
              <Label htmlFor="mf-desc">Description / notes</Label>
              <Input id="mf-desc" value={draft.description} onChange={(e) => update({ description: e.target.value })} />
            </Box>
          </Box>
          {error ? (
            <ErrorText>
              {error}
            </ErrorText>
          ) : null}
          {readOnly ? null : (
            <Row>
              <Button type="submit">Save manifest</Button>
            </Row>
          )}
        </Stack>
      </Card>
      <ManifestContent
        draft={draft}
        resolved={resolved}
        items={items}
        readOnly={readOnly}
        saved={id !== null}
        stash={stash}
        onStash={setStash}
        onChange={(entries, mode) => void changeEntries(entries, mode)}
      />
    </>
  )
}
