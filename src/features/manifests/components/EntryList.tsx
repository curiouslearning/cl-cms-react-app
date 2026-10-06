import ArrowDownwardIcon from '@mui/icons-material/ArrowDownward'
import ArrowUpwardIcon from '@mui/icons-material/ArrowUpward'
import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useId, useState } from 'react'

import type { Channel, ManifestEntry } from '@/shared/api'
import { Button } from '@/shared/ui/button'
import { Card, CardTitle } from '@/shared/ui/card'
import { Label } from '@/shared/ui/label'
import { Field, Muted, Row } from '@/shared/ui/layout'
import { NativeSelect } from '@/shared/ui/native-select'
import { useToast } from '@/shared/ui/toast-context'

import { allCombos, entryLabel, langVersions, moveItem, newEntry, removeAt, replaceAt } from '../model/manifestModel'
import { EntryBadges, EntryFields, PackSummary } from './EntryParts'
import type { ManifestContentProps } from './ManifestContent'
import { useConfirmDevelopment } from './useConfirmDevelopment'

/** "Other" manifests: an ordered list of entries, saved with "Save manifest" (US4 scenario 7). */
export function EntryList({ draft, resolved, items, readOnly, onChange }: ManifestContentProps) {
  const confirmDevelopment = useConfirmDevelopment()
  const entries = draft.entries

  const edit = async (index: number, next: ManifestEntry) => {
    const current = entries[index]
    if (!current) return
    if (next.channel === 'development' && current.channel !== 'development' && !(await confirmDevelopment(entryLabel(current)))) return
    const affectsResolution = next.channel !== current.channel || next.pinnedVersion !== current.pinnedVersion
    onChange(replaceAt(entries, index, next), affectsResolution ? 'validate' : 'local')
  }

  return (
    <>
      <Card aria-label="Content entries">
        <CardTitle>Content entries ({entries.length})</CardTitle>
        {entries.length === 0 ? (
          <Muted>No entries yet{readOnly ? '.' : ' — add content below.'}</Muted>
        ) : null}
        <Stack component="ol" sx={{ gap: 1, listStyle: 'none', m: 0, p: 0 }}>
          {entries.map((entry, i) => {
            const label = entryLabel(entry)
            return (
              <Stack component="li" key={`${label}#${i}`} aria-label={`${i + 1}. ${label}`} sx={{ gap: 1, border: 1, borderColor: 'divider', borderRadius: 2, px: 1.5, py: 1 }}>
                <Row>
                  <Typography component="strong" variant="body2" sx={{ fontWeight: 600 }}>
                    {i + 1}. {label}
                  </Typography>
                  <EntryBadges entry={entry} resolved={resolved[i]} />
                  {readOnly ? null : (
                    <Box component="span" sx={{ ml: 'auto' }}><Row gap={0.5}>
                      <Button variant="outline" size="icon" aria-label={`Move ${label} up`} disabled={i === 0} onClick={() => onChange(moveItem(entries, i, -1), 'validate')}>
                        <ArrowUpwardIcon aria-hidden="true" fontSize="small" />
                      </Button>
                      <Button
                        variant="outline"
                        size="icon"
                        aria-label={`Move ${label} down`}
                        disabled={i === entries.length - 1}
                        onClick={() => onChange(moveItem(entries, i, 1), 'validate')}
                      >
                        <ArrowDownwardIcon aria-hidden="true" fontSize="small" />
                      </Button>
                      <Button variant="destructive" size="sm" aria-label={`Remove ${label}`} onClick={() => onChange(removeAt(entries, i), 'validate')}>
                        Remove
                      </Button>
                    </Row></Box>
                  )}
                </Row>
                <EntryFields
                  entry={entry}
                  versions={langVersions(items, entry)}
                  defaultTitle={resolved[i]?.title ?? ''}
                  disabled={readOnly}
                  onChange={(next) => void edit(i, next)}
                />
                <PackSummary resolved={resolved[i]} />
              </Stack>
            )
          })}
        </Stack>
      </Card>
      {readOnly ? null : <AddEntry draft={draft} items={items} onAdd={(entry) => onChange([...entries, entry], 'validate')} />}
    </>
  )
}

function AddEntry({
  items,
  onAdd,
}: Pick<ManifestContentProps, 'draft' | 'items'> & { readonly onAdd: (entry: ManifestEntry) => void }) {
  const id = useId()
  const toast = useToast()
  const confirmDevelopment = useConfirmDevelopment()
  const combos = allCombos(items)
  const [comboKey, setComboKey] = useState(combos[0]?.key ?? '')
  const [channel, setChannel] = useState<Channel>('production')

  const add = async () => {
    const combo = combos.find((c) => c.key === comboKey)
    if (!combo) {
      toast.show('Pick a content item', 'error')
      return
    }
    if (channel === 'development' && !(await confirmDevelopment(combo.label))) return
    onAdd(newEntry(combo, channel))
  }

  return (
    <Card aria-label="Add content entry">
      <CardTitle>Add content entry</CardTitle>
      <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: { xs: '1fr', sm: '3fr 1fr' } }}>
        <Field>
          <Label htmlFor={`${id}-combo`}>Content (engine / core / language pack)</Label>
          <NativeSelect id={`${id}-combo`} value={comboKey} onChange={(e) => setComboKey(e.target.value)}>
            {combos.length ? (
              combos.map((c) => (
                <option key={c.key} value={c.key}>
                  {c.label}
                </option>
              ))
            ) : (
              <option value="">No content in inventory</option>
            )}
          </NativeSelect>
        </Field>
        <Field>
          <Label htmlFor={`${id}-channel`}>Channel</Label>
          <NativeSelect
            id={`${id}-channel`}
            value={channel}
            onChange={(e) => setChannel(e.target.value === 'development' ? 'development' : 'production')}
          >
            <option value="production">production</option>
            <option value="development">development</option>
          </NativeSelect>
        </Field>
      </Box>
      <Row gap={1.5}>
        <Button onClick={() => void add()}>Add entry</Button>
        <Muted>Development entries require a double confirmation and are badged.</Muted>
      </Row>
    </Card>
  )
}
