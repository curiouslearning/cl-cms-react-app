import { useId } from 'react'

import type { AppContent, SchemaVersionSummary } from '@/shared/api'
import { Label } from '@/shared/ui/label'
import { Field, Muted } from '@/shared/ui/layout'
import { NativeSelect } from '@/shared/ui/native-select'

/** What the switcher asks for: open the content's live version for a revision, or create one for it. */
export type SwitchTarget = { readonly kind: 'open'; readonly revision: number } | { readonly kind: 'create'; readonly revision: number }

/**
 * The content's schema versions (spec 013, US9 scenarios 1–2; research R19): its live versions (one per schema
 * version, marked active and flagged), and "Create version for X" for the app's other schema versions.
 */
export function ContentVersionSwitcher({
  content,
  schemaVersions,
  shownRevision,
  canCreate,
  onSwitch,
}: {
  readonly content: AppContent
  readonly schemaVersions: readonly SchemaVersionSummary[]
  readonly shownRevision: number | null
  /** Editors can create versions; contributors only switch. */
  readonly canCreate: boolean
  readonly onSwitch: (target: SwitchTarget) => void
}) {
  const id = useId()
  const live = new Set(content.versions.map((v) => v.schemaRevision))
  const missing = schemaVersions.filter((v) => !live.has(v.revision)).sort((a, b) => b.revision - a.revision)
  return (
    <Field>
      <Label htmlFor={id}>Schema version shown</Label>
      <NativeSelect
        id={id}
        value={shownRevision === null ? '' : `open:${String(shownRevision)}`}
        onChange={(event) => {
          const [kind, revision] = event.target.value.split(':')
          const n = Number(revision)
          if (kind === 'open' || kind === 'create') onSwitch({ kind, revision: n })
        }}
      >
        {shownRevision === null ? <option value="">Not versioned (stored document)</option> : null}
        {[...content.versions]
          .sort((a, b) => b.schemaRevision - a.schemaRevision)
          .map((v) => (
            <option key={v.id} value={`open:${String(v.schemaRevision)}`}>
              {`${v.schemaVersion} (revision ${String(v.schemaRevision)})${v.active ? ', active' : ''}${v.referencesOutdated ? ', references outdated' : ''}`}
            </option>
          ))}
        {canCreate
          ? missing.map((v) => (
              <option key={v.id} value={`create:${String(v.revision)}`}>
                {`Create version for ${v.schemaVersion} (revision ${String(v.revision)})${v.active ? ', active' : ''}`}
              </option>
            ))
          : null}
      </NativeSelect>
      {content.versions.length === 0 ? <Muted>This content has no version yet: it is the document the previous release stored.</Muted> : null}
    </Field>
  )
}
