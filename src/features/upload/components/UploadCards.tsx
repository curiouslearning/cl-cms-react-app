import Box from '@mui/material/Box'
import CircularProgress from '@mui/material/CircularProgress'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useId, useRef, useState, type FormEvent, type ReactNode } from 'react'

import { isAdmin, useCurrentUser } from '@/features/auth'
import {
  errorMessage,
  ORIENTATIONS,
  useApi,
  type Language,
  type Orientation,
  type RequirementsUploadNotice,
  type ReservedCore,
  type ReservedEngine,
  type SchemaUploadNotice,
} from '@/shared/api'
import { Button } from '@/shared/ui/button'
import { Card, CardDescription, CardTitle } from '@/shared/ui/card'
import { Input } from '@/shared/ui/input'
import { Label } from '@/shared/ui/label'
import { RouterLink } from '@/shared/ui/link'
import { NativeSelect } from '@/shared/ui/native-select'
import { Notice } from '@/shared/ui/notice'
import { useToast } from '@/shared/ui/toast-context'

import {
  coreLevelEngines,
  coreSelectDisabled,
  coresFor,
  engineFormFor,
  engineUploadLabel,
  engineUploadMeta,
  initializedEngines,
  languagePackEngineLabel,
  MAX_ICON_BYTES,
  requirementsOutcome,
  requirementVersionsLink,
  schemaOutcome,
  type EngineFormValues,
} from '../model/uploadRules'

const ORIENTATION_LABEL: Record<Orientation, string> = {
  portrait: 'Portrait',
  landscape: 'Landscape',
  auto: 'Auto (rotates with device)',
}

/** A labelled field; `id` is derived from the card's `useId`. */
function Field({ id, label, children }: { readonly id: string; readonly label: string; readonly children: (id: string) => ReactNode }) {
  return (
    <Stack sx={{ gap: 0.75, minWidth: 0 }}>
      <Label htmlFor={id}>{label}</Label>
      {children(id)}
    </Stack>
  )
}

/**
 * One upload at a time per card (T040): presses while one runs are ignored. The button stays focusable
 * (`aria-disabled`, not `disabled`), as with Sign out.
 */
function useInFlight() {
  const running = useRef(false)
  const [busy, setBusy] = useState(false)
  const run = async (task: () => Promise<void>) => {
    if (running.current) return
    running.current = true
    setBusy(true)
    try {
      await task()
    } finally {
      running.current = false
      setBusy(false)
    }
  }
  return { busy, run }
}

/**
 * The submit button of an upload card. While the upload runs it stays focusable and refuses presses (`aria-disabled`),
 * shows a spinner (hidden from assistive technology, so its name stays) and a polite "Uploading…" status beside it
 * (spec 005, US5). MUI's `loading` is not used: it disables the button, which would drop keyboard focus.
 */
function UploadButton({ busy, children }: { readonly busy: boolean; readonly children: ReactNode }) {
  return (
    <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1.5 }}>
      <Button type="submit" aria-disabled={busy || undefined}>
        {busy ? <CircularProgress aria-hidden="true" size={16} color="inherit" sx={{ mr: 1 }} /> : null}
        {children}
      </Button>
      <Typography role="status" variant="body2" color="textSecondary">
        {busy ? 'Uploading…' : ''}
      </Typography>
    </Box>
  )
}

function useFile() {
  const ref = useRef<HTMLInputElement>(null)
  return {
    ref,
    get: (): File | null => ref.current?.files?.[0] ?? null,
    clear: () => {
      if (ref.current) ref.current.value = ''
    },
  }
}

interface EngineUploadCardProps {
  readonly engines: readonly ReservedEngine[]
  readonly selected: string
  readonly onSelect: (slug: string) => void
  readonly canEdit: boolean
  readonly onUploaded: () => void
}

/** CLT-129: what an engine or book upload did with its ZIP's asset-requirements.json; kept until the next upload. */
interface UploadedRequirements {
  readonly notice: RequirementsUploadNotice | null
  readonly engineSlug: string
  readonly coreSlug: string | null
}

function RequirementsNote({ uploaded }: { readonly uploaded: UploadedRequirements | null }) {
  const outcome = requirementsOutcome(uploaded?.notice ?? null)
  if (uploaded === null || outcome === null) return null
  return (
    <Notice tone={outcome.tone} role={outcome.tone === 'error' ? 'alert' : 'note'}>
      {outcome.text}
      {/* Saved, or the same as a version: that version is on the versions page. */}
      {outcome.tone === 'info' ? (
        <>
          {' '}
          <RouterLink to={requirementVersionsLink(uploaded.engineSlug, uploaded.coreSlug)}>Requirement versions</RouterLink>
        </>
      ) : null}
    </Notice>
  )
}

/** Git Issue 119: what an engine upload did with its ZIP's content-schema.json; kept until the next upload. */
function SchemaNote({ notice }: { readonly notice: SchemaUploadNotice | null }) {
  const user = useCurrentUser()
  const outcome = schemaOutcome(notice, isAdmin(user.role))
  if (outcome === null) return null
  return (
    <Notice tone={outcome.tone} role={outcome.tone === 'error' ? 'alert' : 'note'}>
      {outcome.text}
      {outcome.link ? (
        <>
          {' '}
          <RouterLink to={outcome.link.to}>{outcome.link.label}</RouterLink>
        </>
      ) : null}
    </Notice>
  )
}

/**
 * Git Issue 148: since the API's Git Issue 121, Publish ships the versions the language manifests pin, and an upload
 * changes no manifest (its spec 121, FR-010): a new version ships only once a manifest pins it, by a pin moved to it or
 * by its game added, both on Manifests. The upload's answer doesn't say which applies, so one sentence names both.
 * `manifest` is "<language>'s manifest" for a language pack.
 */
const uploadedMessage = (what: string, version: number, manifest = 'a manifest') =>
  `${what} uploaded (v${String(version)}). Publish doesn't ship it until ${manifest} pins it: move the pin to it, or add the game, on Manifests.`

/** Upload an engine game ZIP; the first upload also sets the engine's metadata (US5 scenarios 3, 4, 7). */
export function EngineUploadCard({ engines, selected, onSelect, canEdit, onUploaded }: EngineUploadCardProps) {
  const api = useApi()
  const toast = useToast()
  const id = useId()
  const file = useFile()
  const reserved = engines.find((e) => e.slug === selected)
  const [values, setValues] = useState<EngineFormValues>(engineFormFor(reserved))
  const [notes, setNotes] = useState('')
  const [shownFor, setShownFor] = useState(selected)
  const [uploaded, setUploaded] = useState<UploadedRequirements | null>(null)
  const [schemaNotice, setSchemaNotice] = useState<SchemaUploadNotice | null>(null)
  if (shownFor !== selected) {
    // A different engine was picked (here or by reserving a new slug): show its metadata.
    setShownFor(selected)
    setValues(engineFormFor(reserved))
  }
  const metaLocked = reserved?.initialized === true && !canEdit
  const set = (patch: Partial<EngineFormValues>) => setValues((v) => ({ ...v, ...patch }))

  const flight = useInFlight()
  const submit = async (event: FormEvent) => {
    event.preventDefault()
    const zip = file.get()
    if (!zip) return toast.show('Choose a ZIP', 'error')
    if (!selected) return toast.show('Pick a reserved engine', 'error')
    setUploaded(null)
    setSchemaNotice(null)
    try {
      const { item, requirements, schema } = await api.uploads.uploadEngine({ engineSlug: selected, file: zip, versionNotes: notes.trim(), meta: engineUploadMeta(reserved, canEdit, values) })
      toast.show(uploadedMessage('Engine', item.version))
      setUploaded({ notice: requirements, engineSlug: selected, coreSlug: null })
      setSchemaNotice(schema)
      file.clear()
      setNotes('')
      onUploaded()
    } catch (e) {
      toast.show(errorMessage(e), 'error')
    }
  }

  return (
    <Card aria-label="Upload engine game ZIP">
      <CardTitle>Upload engine game ZIP</CardTitle>
      <Stack component="form" onSubmit={(e) => {
          e.preventDefault()
          void flight.run(() => submit(e))
        }} sx={{ gap: 1.5 }}>
        <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' } }}>
          <Field id={`${id}-engine`} label="Reserved engine slug">
            {(fid) => (
              <NativeSelect id={fid} value={selected} onChange={(e) => onSelect(e.target.value)}>
                <option value="">— pick a reserved engine —</option>
                {engines.map((e) => (
                  <option key={e.slug} value={e.slug}>
                    {engineUploadLabel(e)}
                  </option>
                ))}
              </NativeSelect>
            )}
          </Field>
          <Field id={`${id}-title`} label="Title (required on first upload)">
            {(fid) => <Input id={fid} value={values.title} disabled={metaLocked} onChange={(e) => set({ title: e.target.value })} placeholder="Feed The Monster" />}
          </Field>
          <Field id={`${id}-url`} label="URL template (required on first upload)">
            {(fid) => (
              <Input id={fid} value={values.urlTemplate} disabled={metaLocked} onChange={(e) => set({ urlTemplate: e.target.value })} placeholder="https://…/?cr_lang={lang}" />
            )}
          </Field>
          <Field id={`${id}-core`} label="Has core level?">
            {(fid) => (
              <NativeSelect id={fid} value={values.hasCoreLevel ? 'true' : 'false'} disabled={metaLocked} onChange={(e) => set({ hasCoreLevel: e.target.value === 'true' })}>
                <option value="false">No (engine + lang)</option>
                <option value="true">Yes (engine + core + lang)</option>
              </NativeSelect>
            )}
          </Field>
          <Field id={`${id}-orientation`} label="Orientation">
            {(fid) => (
              <NativeSelect
                id={fid}
                value={values.orientation}
                disabled={metaLocked}
                onChange={(e) => set({ orientation: ORIENTATIONS.find((o) => o === e.target.value) ?? 'portrait' })}
              >
                {ORIENTATIONS.map((o) => (
                  <option key={o} value={o}>
                    {ORIENTATION_LABEL[o]}
                  </option>
                ))}
              </NativeSelect>
            )}
          </Field>
        </Box>
        {metaLocked ? <Typography variant="body2" color="textSecondary">This engine's settings are managed by editors; your upload adds a new version.</Typography> : null}
        <Field id={`${id}-notes`} label="Version notes (optional)">
          {(fid) => <Input id={fid} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="What changed in this version?" />}
        </Field>
        <Field id={`${id}-file`} label="ZIP file">
          {(fid) => <Input id={fid} ref={file.ref} type="file" accept=".zip" />}
        </Field>
        <UploadButton busy={flight.busy}>Upload engine</UploadButton>
        <RequirementsNote uploaded={uploaded} />
        <SchemaNote notice={schemaNotice} />
      </Stack>
    </Card>
  )
}

interface CoreUploadCardProps {
  readonly engines: readonly ReservedEngine[]
  readonly cores: readonly ReservedCore[]
  readonly selected: { readonly engineSlug: string; readonly slug: string }
  readonly onSelect: (selected: { engineSlug: string; slug: string }) => void
  readonly onUploaded: () => void
}

/** Upload a core content ZIP for engines with a core level. */
export function CoreUploadCard({ engines, cores, selected, onSelect, onUploaded }: CoreUploadCardProps) {
  const api = useApi()
  const toast = useToast()
  const id = useId()
  const file = useFile()
  const [title, setTitle] = useState('')
  const [notes, setNotes] = useState('')
  const [uploaded, setUploaded] = useState<UploadedRequirements | null>(null)

  const flight = useInFlight()
  const submit = async (event: FormEvent) => {
    event.preventDefault()
    const zip = file.get()
    if (!zip) return toast.show('Choose a ZIP', 'error')
    setUploaded(null)
    try {
      const { item, requirements } = await api.uploads.uploadCore({ engineSlug: selected.engineSlug, bookSlug: selected.slug, bookTitle: title.trim(), versionNotes: notes.trim(), file: zip })
      toast.show(uploadedMessage('Core content', item.version))
      setUploaded({ notice: requirements, engineSlug: selected.engineSlug, coreSlug: selected.slug })
      file.clear()
      setNotes('')
      onUploaded()
    } catch (e) {
      toast.show(errorMessage(e), 'error')
    }
  }

  return (
    <Card aria-label="Upload core content ZIP">
      <CardTitle>Upload core content ZIP (engines with a core level)</CardTitle>
      <Stack component="form" onSubmit={(e) => {
          e.preventDefault()
          void flight.run(() => submit(e))
        }} sx={{ gap: 1.5 }}>
        <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' } }}>
          <Field id={`${id}-engine`} label="Initialized core-level engine">
            {(fid) => (
              <NativeSelect id={fid} value={selected.engineSlug} onChange={(e) => onSelect({ engineSlug: e.target.value, slug: '' })}>
                <option value="">— pick an engine —</option>
                {coreLevelEngines(engines).map((e) => (
                  <option key={e.slug} value={e.slug}>
                    {e.slug}
                  </option>
                ))}
              </NativeSelect>
            )}
          </Field>
          <Field id={`${id}-core`} label="Reserved core slug">
            {(fid) => (
              <NativeSelect
                id={fid}
                value={selected.slug}
                disabled={coreSelectDisabled(engines, selected.engineSlug)}
                onChange={(e) => onSelect({ ...selected, slug: e.target.value })}
              >
                <option value="">{selected.engineSlug ? '— pick a reserved core —' : 'Select an engine first'}</option>
                {coresFor(cores, selected.engineSlug).map((c) => (
                  <option key={c.slug} value={c.slug}>
                    {c.slug}
                  </option>
                ))}
              </NativeSelect>
            )}
          </Field>
        </Box>
        <Field id={`${id}-title`} label="Core title">
          {(fid) => <Input id={fid} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="The Fox" />}
        </Field>
        <Field id={`${id}-notes`} label="Version notes (optional)">
          {(fid) => <Input id={fid} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="What changed in this version?" />}
        </Field>
        <Field id={`${id}-file`} label="ZIP file">
          {(fid) => <Input id={fid} ref={file.ref} type="file" accept=".zip" />}
        </Field>
        <UploadButton busy={flight.busy}>Upload core content</UploadButton>
        <RequirementsNote uploaded={uploaded} />
      </Stack>
    </Card>
  )
}

interface LanguagePackCardProps {
  readonly engines: readonly ReservedEngine[]
  readonly cores: readonly ReservedCore[]
  readonly languages: readonly Language[]
  readonly onUploaded: () => void
}

/** Upload a language pack ZIP with its required app icon (spec 019; US5 scenarios 5–7 of spec 001). */
export function LanguagePackCard({ engines, cores, languages, onUploaded }: LanguagePackCardProps) {
  const api = useApi()
  const toast = useToast()
  const id = useId()
  const file = useFile()
  const icon = useFile()
  const [engineSlug, setEngineSlug] = useState('')
  const [langCode, setLangCode] = useState('')
  const [bookSlug, setBookSlug] = useState('')
  const [notes, setNotes] = useState('')
  const coreDisabled = coreSelectDisabled(engines, engineSlug)

  const flight = useInFlight()
  const submit = async (event: FormEvent) => {
    event.preventDefault()
    const zip = file.get()
    if (!zip) return toast.show('Choose a ZIP', 'error')
    if (!langCode) return toast.show('Pick a language (add new ones on the Languages page)', 'error')
    // Spec 019: an app without an icon is not published, so the newest pack must carry one (the API refuses it too,
    // but only after the whole ZIP has been sent).
    const png = icon.get()
    if (!png) return toast.show('Choose an app icon (PNG). Every new version needs one.', 'error')
    if (png.size > MAX_ICON_BYTES) return toast.show('The app icon must be 2 MB or smaller.', 'error')
    try {
      const item = await api.uploads.uploadLanguagePack({
        engineSlug,
        langCode,
        bookSlug: coreDisabled ? null : bookSlug || null,
        versionNotes: notes.trim(),
        file: zip,
        icon: png,
      })
      const language = item.languageDisplayName ?? languages.find((l) => l.code === langCode)?.displayName ?? langCode
      toast.show(uploadedMessage('Language pack', item.version, `${language}'s manifest`))
      file.clear()
      icon.clear()
      setNotes('')
      onUploaded()
    } catch (e) {
      toast.show(errorMessage(e), 'error')
    }
  }

  return (
    <Card aria-label="Upload language pack (ZIP + app icon)">
      <CardTitle>Upload language pack (ZIP + app icon)</CardTitle>
      <Stack component="form" onSubmit={(e) => {
          e.preventDefault()
          void flight.run(() => submit(e))
        }} sx={{ gap: 1.5 }}>
        <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' } }}>
          <Field id={`${id}-engine`} label="Initialized engine">
            {(fid) => (
              <NativeSelect
                id={fid}
                value={engineSlug}
                onChange={(e) => {
                  setEngineSlug(e.target.value)
                  setBookSlug('')
                }}
              >
                <option value="">— pick an initialized engine —</option>
                {initializedEngines(engines).map((e) => (
                  <option key={e.slug} value={e.slug}>
                    {languagePackEngineLabel(e)}
                  </option>
                ))}
              </NativeSelect>
            )}
          </Field>
          <Field id={`${id}-lang`} label="Language">
            {(fid) => (
              <NativeSelect id={fid} value={langCode} onChange={(e) => setLangCode(e.target.value)}>
                <option value="">— pick a language —</option>
                {languages.map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.code} — {l.displayName}
                  </option>
                ))}
              </NativeSelect>
            )}
          </Field>
          <Field id={`${id}-core`} label="Reserved core slug (required for core-level engines)">
            {(fid) => (
              <NativeSelect id={fid} value={bookSlug} disabled={coreDisabled} onChange={(e) => setBookSlug(e.target.value)}>
                <option value="">{engineSlug ? (coreDisabled ? '— no core —' : '— pick a reserved core —') : 'Select an engine first'}</option>
                {coreDisabled
                  ? null
                  : coresFor(cores, engineSlug).map((c) => (
                      <option key={c.slug} value={c.slug}>
                        {c.slug}
                      </option>
                    ))}
              </NativeSelect>
            )}
          </Field>
        </Box>
        <CardDescription>
          Languages are managed on the{' '}
          <RouterLink to="/languages">Languages page</RouterLink>{' '}
          — add a language there before uploading content for it.
        </CardDescription>
        <Field id={`${id}-notes`} label="Version notes (optional)">
          {(fid) => <Input id={fid} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="What changed in this version?" />}
        </Field>
        <Field id={`${id}-file`} label="ZIP file">
          {(fid) => <Input id={fid} ref={file.ref} type="file" accept=".zip" />}
        </Field>
        <Field id={`${id}-icon`} label="App icon (PNG)">
          {(fid) => (
            <>
              <Input id={fid} ref={icon.ref} type="file" accept="image/png" aria-describedby={`${fid}-hint`} />
              <Typography id={`${fid}-hint`} variant="body2" color="textSecondary">
                Needed for every new version. Without it, the app is hidden from learners.
              </Typography>
            </>
          )}
        </Field>
        <UploadButton busy={flight.busy}>Upload language pack</UploadButton>
      </Stack>
    </Card>
  )
}
