import { useState } from 'react'

import type { ManifestEntry } from '@/shared/api'
import { Button } from '@/shared/ui/button'
import { Card, CardDescription, CardTitle } from '@/shared/ui/card'

import {
  checklistRows,
  entryLabel,
  langVersions,
  newEntry,
  removeAt,
  replaceAt,
  stashKey,
  type ChecklistRow,
} from '../model/manifestModel'
import type { ManifestContentProps } from './ManifestContent'
import { EntryBadges, EntryFields, PackSummary } from './EntryParts'
import { useConfirmDevelopment } from './useConfirmDevelopment'

/** Language manifests: tick the content of that language to include it (US4 scenarios 3–6). */
export function LanguageChecklist({ draft, resolved, items, readOnly, stash, onStash, onChange }: ManifestContentProps) {
  const langCode = draft.langCode ?? ''
  const rows = checklistRows(draft.entries, items, langCode)
  const [editing, setEditing] = useState<string | null>(null)

  const toggle = (row: ChecklistRow, include: boolean) => {
    if (include && row.entryIndex < 0) {
      const remembered = stash.get(stashKey(row.combo))
      onChange([...draft.entries, remembered ?? newEntry(row.combo)], 'persist')
    } else if (!include && row.entryIndex >= 0) {
      const entry = draft.entries[row.entryIndex]
      if (entry) onStash(new Map([...stash, [stashKey(entry), entry]]))
      if (editing === row.key) setEditing(null)
      onChange(removeAt(draft.entries, row.entryIndex), 'persist')
    }
  }

  return (
    <Card aria-label={`Content for ${langCode}`}>
      <CardTitle>
        Content for {langCode} ({draft.entries.length} included)
      </CardTitle>
      <CardDescription>
        Tick a box to include that app in this manifest. Settings of unticked rows are remembered while this editor is open.
      </CardDescription>
      {rows.length === 0 ? <p className="text-muted-foreground text-sm">No language packs uploaded for {langCode} yet.</p> : null}
      <ul className="flex flex-col gap-2">
        {rows.map((row) => (
          <ChecklistItem
            key={row.key}
            row={row}
            entry={draft.entries[row.entryIndex]}
            resolved={resolved[row.entryIndex]}
            readOnly={readOnly}
            editing={editing === row.key}
            versions={langVersions(items, row.combo)}
            onToggle={(include) => toggle(row, include)}
            onEdit={() => setEditing((k) => (k === row.key ? null : row.key))}
            onSave={(entry) => {
              setEditing(null)
              onChange(replaceAt(draft.entries, row.entryIndex, entry), 'persist')
            }}
          />
        ))}
      </ul>
    </Card>
  )
}

interface ChecklistItemProps {
  readonly row: ChecklistRow
  readonly entry: ManifestEntry | undefined
  readonly resolved: ManifestContentProps['resolved'][number] | undefined
  readonly readOnly: boolean
  readonly editing: boolean
  readonly versions: ReturnType<typeof langVersions>
  readonly onToggle: (include: boolean) => void
  readonly onEdit: () => void
  readonly onSave: (entry: ManifestEntry) => void
}

function ChecklistItem({ row, entry, resolved, readOnly, editing, versions, onToggle, onEdit, onSave }: ChecklistItemProps) {
  const included = entry !== undefined
  return (
    <li className="rounded-lg border px-3 py-2">
      <div className="flex items-center gap-3">
        <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 text-sm font-semibold">
          <input type="checkbox" className="size-4" checked={included} disabled={readOnly} onChange={(e) => onToggle(e.target.checked)} />
          <span className="truncate">{row.label}</span>
        </label>
        {entry ? (
          <span className="flex items-center gap-2">
            <EntryBadges entry={entry} resolved={resolved} />
            {readOnly ? null : (
              <Button variant="outline" size="sm" aria-label={`${editing ? 'Close' : 'Edit'} settings for ${row.label}`} onClick={onEdit}>
                {editing ? 'Close' : 'Edit'}
              </Button>
            )}
          </span>
        ) : null}
      </div>
      {included ? <PackSummary resolved={resolved} /> : null}
      {entry && editing && !readOnly ? (
        <RowSettings key={JSON.stringify(entry)} entry={entry} defaultTitle={resolved?.title ?? ''} versions={versions} onSave={onSave} />
      ) : null}
    </li>
  )
}

function RowSettings({
  entry,
  defaultTitle,
  versions,
  onSave,
}: {
  readonly entry: ManifestEntry
  readonly defaultTitle: string
  readonly versions: ReturnType<typeof langVersions>
  readonly onSave: (entry: ManifestEntry) => void
}) {
  const [value, setValue] = useState(entry)
  const confirmDevelopment = useConfirmDevelopment()
  const save = async () => {
    if (value.channel === 'development' && entry.channel !== 'development' && !(await confirmDevelopment(entryLabel(entry)))) {
      setValue((v) => ({ ...v, channel: entry.channel }))
      return
    }
    onSave({ ...value, title: value.title?.trim() || null })
  }
  return (
    <div className="mt-2 grid gap-2">
      <EntryFields entry={value} versions={versions} defaultTitle={defaultTitle} onChange={setValue} />
      <Button size="sm" className="self-start justify-self-start" onClick={() => void save()}>
        Save
      </Button>
    </div>
  )
}
