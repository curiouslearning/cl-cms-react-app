import { useId } from 'react'

import { USER_TYPES, type InventoryItem, type ManifestEntry, type ResolvedEntry, type EntryUserType } from '@/shared/api'
import { fmtBytes } from '@/shared/lib/format'
import { Badge } from '@/shared/ui/badge'
import { Input } from '@/shared/ui/input'
import { Label } from '@/shared/ui/label'
import { NativeSelect } from '@/shared/ui/native-select'

/** Channel, broken and dev-pack badges of an included entry. */
export function EntryBadges({ entry, resolved }: { readonly entry: ManifestEntry; readonly resolved: ResolvedEntry | undefined }) {
  return (
    <span className="flex items-center gap-1.5">
      <Badge variant={entry.channel === 'development' ? 'warning' : 'success'}>{entry.channel}</Badge>
      {resolved && !resolved.valid ? (
        <Badge variant="destructive" title={resolved.problems.join('; ')}>
          broken
        </Badge>
      ) : null}
      {resolved?.valid && resolved.development && entry.channel !== 'development' ? (
        <Badge variant="warning" title="Resolves to development content">
          dev pack
        </Badge>
      ) : null}
    </span>
  )
}

/** The packs an entry resolves to, and its problems. */
export function PackSummary({ resolved }: { readonly resolved: ResolvedEntry | undefined }) {
  return (
    <div className="text-muted-foreground text-xs">
      {resolved && resolved.packs.length > 0 ? (
        <p>
          {resolved.packs
            .map((p) => `${p.name} v${p.version} (${fmtBytes(p.size)}, ${p.status}, id ${p.itemId.slice(0, 8)}…)`)
            .join(' · ')}
        </p>
      ) : (
        <p>no packs resolved</p>
      )}
      {resolved && !resolved.valid ? <p className="text-destructive">{resolved.problems.join(' · ')}</p> : null}
    </div>
  )
}

interface EntryFieldsProps {
  readonly entry: ManifestEntry
  /** Stored versions of this entry's language pack, newest first. */
  readonly versions: readonly InventoryItem[]
  readonly defaultTitle: string
  readonly disabled?: boolean
  readonly onChange: (entry: ManifestEntry) => void
}

/** The select's value back to an entry's user type: empty means the engine default; anything else is kept as is. */
const userTypeOf = (value: string): EntryUserType | null => (value === '' ? null : value)

const isKnownUserType = (value: string): boolean => USER_TYPES.some((u) => u === value)

/** Title override, user type, channel, pinned version and cacheable for one entry. */
export function EntryFields({ entry, versions, defaultTitle, disabled = false, onChange }: EntryFieldsProps) {
  const id = useId()
  const set = (patch: Partial<ManifestEntry>) => onChange({ ...entry, ...patch })
  const pinnedMissing = entry.pinnedVersion !== null && !versions.some((v) => v.version === entry.pinnedVersion)
  return (
    <fieldset disabled={disabled} className="grid gap-2 sm:grid-cols-[2fr_1fr_1fr_1fr_1fr]">
      <div className="grid gap-1">
        <Label htmlFor={`${id}-title`}>Title override</Label>
        <Input
          id={`${id}-title`}
          value={entry.title ?? ''}
          placeholder={defaultTitle || '(default)'}
          onChange={(e) => set({ title: e.target.value || null })}
        />
      </div>
      <div className="grid gap-1">
        <Label htmlFor={`${id}-user`}>User type</Label>
        <NativeSelect id={`${id}-user`} value={entry.userType ?? ''} onChange={(e) => set({ userType: userTypeOf(e.target.value) })}>
          <option value="">engine default</option>
          {USER_TYPES.map((u) => (
            <option key={u} value={u}>
              {u}
            </option>
          ))}
          {/* A value the server stored that this CMS doesn't know: keep it selectable, so saving sends it back. */}
          {entry.userType !== null && !isKnownUserType(entry.userType) ? (
            <option value={entry.userType}>(unknown: {entry.userType})</option>
          ) : null}
        </NativeSelect>
      </div>
      <div className="grid gap-1">
        <Label htmlFor={`${id}-channel`}>Channel</Label>
        <NativeSelect
          id={`${id}-channel`}
          value={entry.channel}
          onChange={(e) => set({ channel: e.target.value === 'development' ? 'development' : 'production' })}
        >
          <option value="production">production</option>
          <option value="development">development</option>
        </NativeSelect>
      </div>
      <div className="grid gap-1">
        <Label htmlFor={`${id}-pin`}>Pinned lang version</Label>
        <NativeSelect
          id={`${id}-pin`}
          value={entry.pinnedVersion === null ? '' : String(entry.pinnedVersion)}
          onChange={(e) => {
            const n = Number.parseInt(e.target.value, 10)
            set({ pinnedVersion: Number.isNaN(n) ? null : n })
          }}
        >
          <option value="">track latest</option>
          {versions.map((v) => (
            <option key={v.id} value={v.version}>
              v{v.version} ({v.status}){v.versionNotes ? ` — ${v.versionNotes.slice(0, 60)}` : ''}
            </option>
          ))}
          {pinnedMissing ? <option value={String(entry.pinnedVersion)}>v{entry.pinnedVersion} (missing!)</option> : null}
        </NativeSelect>
      </div>
      <div className="grid gap-1">
        <Label htmlFor={`${id}-cache`}>Cacheable</Label>
        <NativeSelect id={`${id}-cache`} value={entry.cacheable ? 'true' : 'false'} onChange={(e) => set({ cacheable: e.target.value === 'true' })}>
          <option value="true">yes</option>
          <option value="false">no</option>
        </NativeSelect>
      </div>
    </fieldset>
  )
}
