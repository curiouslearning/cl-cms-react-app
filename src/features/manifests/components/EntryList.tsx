import { ArrowDown, ArrowUp } from 'lucide-react'
import { useId, useState } from 'react'

import type { Channel, ManifestEntry } from '@/shared/api'
import { Button } from '@/shared/ui/button'
import { Card, CardTitle } from '@/shared/ui/card'
import { Label } from '@/shared/ui/label'
import { NativeSelect } from '@/shared/ui/native-select'
import { useToast } from '@/shared/ui/toast-context'

import { allCombos, entryLabel, langVersions, moveItem, newEntry, removeAt, replaceAt } from '../model/manifestModel'
import type { ManifestContentProps } from './ManifestContent'
import { EntryBadges, EntryFields, PackSummary } from './EntryParts'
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
          <p className="text-muted-foreground text-sm">No entries yet{readOnly ? '.' : ' — add content below.'}</p>
        ) : null}
        <ol className="flex flex-col gap-2">
          {entries.map((entry, i) => {
            const label = entryLabel(entry)
            return (
              <li key={`${label}#${i}`} aria-label={`${i + 1}. ${label}`} className="grid gap-2 rounded-lg border px-3 py-2">
                <div className="flex flex-wrap items-center gap-2">
                  <strong className="text-sm">
                    {i + 1}. {label}
                  </strong>
                  <EntryBadges entry={entry} resolved={resolved[i]} />
                  {readOnly ? null : (
                    <span className="ml-auto flex gap-1">
                      <Button variant="outline" size="icon" className="size-8" aria-label={`Move ${label} up`} disabled={i === 0} onClick={() => onChange(moveItem(entries, i, -1), 'validate')}>
                        <ArrowUp aria-hidden="true" />
                      </Button>
                      <Button
                        variant="outline"
                        size="icon"
                        className="size-8"
                        aria-label={`Move ${label} down`}
                        disabled={i === entries.length - 1}
                        onClick={() => onChange(moveItem(entries, i, 1), 'validate')}
                      >
                        <ArrowDown aria-hidden="true" />
                      </Button>
                      <Button variant="destructive" size="sm" aria-label={`Remove ${label}`} onClick={() => onChange(removeAt(entries, i), 'validate')}>
                        Remove
                      </Button>
                    </span>
                  )}
                </div>
                <EntryFields
                  entry={entry}
                  versions={langVersions(items, entry)}
                  defaultTitle={resolved[i]?.title ?? ''}
                  disabled={readOnly}
                  onChange={(next) => void edit(i, next)}
                />
                <PackSummary resolved={resolved[i]} />
              </li>
            )
          })}
        </ol>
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
      <div className="grid gap-3 sm:grid-cols-[3fr_1fr]">
        <div className="grid gap-1">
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
        </div>
        <div className="grid gap-1">
          <Label htmlFor={`${id}-channel`}>Channel</Label>
          <NativeSelect
            id={`${id}-channel`}
            value={channel}
            onChange={(e) => setChannel(e.target.value === 'development' ? 'development' : 'production')}
          >
            <option value="production">production</option>
            <option value="development">development</option>
          </NativeSelect>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Button onClick={() => void add()}>Add entry</Button>
        <span className="text-muted-foreground text-sm">Development entries require a double confirmation and are badged.</span>
      </div>
    </Card>
  )
}
