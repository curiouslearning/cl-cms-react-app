import type { ChangeEvent } from 'react'

import type { GameManifestEntry, InventoryItem, ManifestPart } from '@/shared/api'
import { NativeSelect } from '@/shared/ui/native-select'

import { partLabel, PIN_GONE_TEXT, pinIsGone } from '../model/manifestWords'

/**
 * An editor's pin control for one part (Git Issue 123, US3): the part's uploaded versions, newest first, with the
 * pinned one chosen. It stays on the pinned version until the manifest answers, so a cancelled or refused change
 * leaves it there. While a write runs it is `aria-disabled` and ignores changes.
 */
export function PinSelect({
  entry,
  part,
  versions,
  busy,
  onChoose,
}: {
  readonly entry: GameManifestEntry
  readonly part: ManifestPart
  readonly versions: readonly InventoryItem[]
  readonly busy: boolean
  readonly onChoose: (item: InventoryItem) => void
}) {
  const newestId = versions[0]?.id
  const choose = (event: ChangeEvent<HTMLSelectElement>) => {
    const item = versions.find((v) => v.id === event.target.value)
    if (busy || !item || item.id === part.pinned?.id) return
    onChoose(item)
  }
  return (
    <NativeSelect
      compact
      aria-label={`${partLabel(part.kind)} version of ${entry.title}`}
      aria-disabled={busy || undefined}
      value={part.pinned?.id ?? ''}
      onChange={choose}
    >
      {part.pinned === null ? <option value="">{pinIsGone(entry, part) ? PIN_GONE_TEXT : 'Nothing pinned'}</option> : null}
      {part.pinned !== null && !versions.some((v) => v.id === part.pinned?.id) ? (
        <option value={part.pinned.id}>{`v${String(part.pinned.version)}`}</option>
      ) : null}
      {versions.map((v) => (
        <option key={v.id} value={v.id}>
          {`v${String(v.version)}${v.id === newestId ? ' (newest)' : ''}`}
        </option>
      ))}
    </NativeSelect>
  )
}
