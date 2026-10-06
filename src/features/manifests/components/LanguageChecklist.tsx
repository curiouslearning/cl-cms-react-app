import Box from '@mui/material/Box'
import Checkbox from '@mui/material/Checkbox'
import FormControlLabel from '@mui/material/FormControlLabel'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useState } from 'react'

import type { ManifestEntry } from '@/shared/api'
import { Button } from '@/shared/ui/button'
import { Card, CardDescription, CardTitle } from '@/shared/ui/card'
import { Muted, Row } from '@/shared/ui/layout'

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
import { EntryBadges, EntryFields, PackSummary } from './EntryParts'
import type { ManifestContentProps } from './ManifestContent'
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
      {rows.length === 0 ? <Muted>No language packs uploaded for {langCode} yet.</Muted> : null}
      <Stack component="ul" sx={{ gap: 1, listStyle: 'none', m: 0, p: 0 }}>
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
      </Stack>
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
    <Box component="li" sx={{ border: 1, borderColor: 'divider', borderRadius: 2, px: 1.5, py: 1 }}>
      <Row gap={1.5}>
        <FormControlLabel
          sx={{ flex: 1, minWidth: 0, m: 0, gap: 0.5 }}
          control={<Checkbox size="small" checked={included} disabled={readOnly} onChange={(e) => onToggle(e.target.checked)} />}
          label={
            <Typography variant="body2" noWrap sx={{ fontWeight: 600 }}>
              {row.label}
            </Typography>
          }
        />
        {entry ? (
          <Row>
            <EntryBadges entry={entry} resolved={resolved} />
            {readOnly ? null : (
              <Button variant="outline" size="sm" aria-label={`${editing ? 'Close' : 'Edit'} settings for ${row.label}`} onClick={onEdit}>
                {editing ? 'Close' : 'Edit'}
              </Button>
            )}
          </Row>
        ) : null}
      </Row>
      {included ? <PackSummary resolved={resolved} /> : null}
      {entry && editing && !readOnly ? (
        <RowSettings key={JSON.stringify(entry)} entry={entry} defaultTitle={resolved?.title ?? ''} versions={versions} onSave={onSave} />
      ) : null}
    </Box>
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
    <Stack sx={{ mt: 1, gap: 1, alignItems: 'flex-start' }}>
      <EntryFields entry={value} versions={versions} defaultTitle={defaultTitle} onChange={setValue} />
      <Button size="sm" onClick={() => void save()}>
        Save
      </Button>
    </Stack>
  )
}
